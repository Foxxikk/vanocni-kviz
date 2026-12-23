import { HttpError, mutate } from "@/lib/db";
import { clean, codeOf, type Ctx, handler, requireHost, token } from "@/lib/http";
import { compose, settleAfter } from "@/lib/auto";
import { findProblems, freshState, goNext, goPrev, goTiebreak, fitRounds, MAX_TEAMS, schedule } from "@/lib/game";
import { voiceId } from "@/lib/hlas";
import { EMOJI } from "@/lib/teams";
import type { GameState } from "@/lib/types";

export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const b = await req.json().catch(() => ({}));
  await mutate(code, async (tx, game) => {
    requireHost(req, game);
    const save = (s: GameState) => tx`update games set state = ${tx.json(s as never)} where code = ${code}`;
    // dvojklik nebo druhé zařízení moderátora nesmí přeskočit krok
    const checkSeq = () => {
      if (b.seq !== game.state.seq) throw new HttpError(409, "Hra se mezitím posunula.");
    };
    const team = () => {
      const t = game.teams.find((x) => x.id === b.teamId);
      if (!t) throw new HttpError(404, "Tenhle tým už ve hře není.");
      return t;
    };
    switch (b.action) {
      case "next": {
        checkSeq();
        if (game.state.phase === "lobby") {
          if (!game.teams.length) throw new HttpError(409, "Ještě se nepřipojil žádný tým.");
          const p = findProblems(game.rounds);
          if (p.length) throw new HttpError(409, `Než začnete, doplňte otázky. ${p[0]}`);
          await compose(tx, game);
        }
        const s = goNext(game);
        if (s) await save(s);
        return;
      }
      case "prev": {
        checkSeq();
        const s = goPrev(game);
        if (s) await save(s);
        return;
      }
      case "tiebreak": {
        checkSeq();
        const s = goTiebreak(game);
        if (!s) throw new HttpError(409, "Rozstřel jde spustit až po posledním kole.");
        await save(s);
        return;
      }
      case "time": {
        const { deadline, nextAt } = game.state;
        const later = (t: number | null | undefined) => Math.max(Date.now(), t ?? 0) + 30000;
        await save({ ...game.state, deadline: deadline ? later(deadline) : null, nextAt: nextAt ? later(nextAt) : null });
        return;
      }
      case "length":
        if (game.state.phase !== "lobby") throw new HttpError(409, "Tohle jde měnit jen před začátkem.");
        await save({ ...game.state, limit: [3, 5].includes(b.limit) ? b.limit : 0 });
        return;
      case "pace":
        await save({ ...game.state, pace: [0.7, 1.4].includes(b.pace) ? b.pace : 1 });
        return;
      case "longer": {
        // delší přestávka
        const { nextAt } = game.state;
        if (nextAt) await save({ ...game.state, nextAt: Math.max(Date.now(), nextAt) + 120000 });
        return;
      }
      case "dropPhoto": {
        const t = team();
        await tx`update teams set photo = null where id = ${t.id}`;
        if (t.photo) await tx`delete from media where id = ${t.photo} and code = ${code}`;
        return;
      }
      case "auto": {
        const n = (v: unknown, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v)) || min));
        const s: GameState = { ...game.state, auto: b.on ? { expect: n(b.expect, 1, MAX_TEAMS), pause: n(b.pause, 0, 30), voice: !!b.voice, speaker: voiceId(b.speaker) } : null };
        // změna nastavení za běhu nesmí restartovat časovač, jen zapnutí a vypnutí
        if (!s.auto) Object.assign(s, { nextAt: null, held: null });
        else if (!game.state.auto || s.phase === "lobby") {
          const { deadline } = s;
          schedule(game, s);
          if (!s.deadline) s.deadline = deadline;
        }
        await save(s);
        return;
      }
      case "typing":
      case "personal": {
        if (game.state.phase !== "lobby") throw new HttpError(409, "Tohle jde měnit jen před začátkem.");
        // otázky s možnostmi i uznávanými odpověďmi jdou hrát oběma způsoby
        const rounds = b.action === "personal"
          ? game.rounds.map((r) => (r.generated ? { ...r, enabled: !!b.on } : r))
          : game.rounds.map((r) => ({ ...r, questions: r.questions.map((q) => (q.accept && (q.options?.length ?? 0) > 1 ? { ...q, type: b.on ? "text" as const : "choice" as const } : q)) }));
        await tx`update games set rounds = ${tx.json(rounds as never)}, rounds_rev = rounds_rev + 1 where code = ${code}`;
        return;
      }
      case "hold": {
        const { nextAt, deadline, auto, held } = game.state;
        if (!auto || held || !nextAt) return;
        const now = Date.now();
        await save({ ...game.state, nextAt: null, deadline: null, held: { next: Math.max(1000, nextAt - now), deadline: deadline ? Math.max(1000, deadline - now) : null } });
        return;
      }
      case "resume": {
        const { held } = game.state;
        if (!held) return;
        const now = Date.now();
        await save({ ...game.state, held: null, nextAt: now + held.next, deadline: held.deadline ? now + held.deadline : null });
        return;
      }
      case "play":
        await save({ ...game.state, play: game.state.play + 1 });
        return;
      case "mark":
        await tx`update answers set override = ${typeof b.ok === "boolean" ? b.ok : null} where code = ${code} and team_id = ${team().id} and qid = ${String(b.qid)}`;
        return;
      case "setAnswer": {
        const qid = String(b.qid);
        if (!game.rounds.some((r) => r.questions.some((q) => q.id === qid))) throw new HttpError(404, "Tahle otázka ve hře není.");
        await tx`insert into answers (code, team_id, qid, value, by_name) values (${code}, ${team().id}, ${qid}, ${clean(b.value, 120)}, 'moderátor')
          on conflict (team_id, qid) do update set value = excluded.value, by_name = excluded.by_name, override = null, updated_at = now()`;
        return;
      }
      case "bonus":
        await tx`update teams set bonus = bonus + ${b.delta > 0 ? 1 : -1} where id = ${team().id}`;
        return;
      case "rename": {
        const name = clean(b.name, 24);
        if (name) await tx`update teams set name = ${name} where id = ${team().id}`;
        return;
      }
      case "addTeam": {
        const name = clean(b.name, 24);
        if (!name) throw new HttpError(400, "Napište jméno týmu.");
        if (game.teams.length >= MAX_TEAMS) throw new HttpError(409, `Víc než ${MAX_TEAMS} týmů se nevejde.`);
        const used = new Set(game.teams.map((t) => t.color));
        const color = Array.from({ length: MAX_TEAMS }, (_, i) => i).find((i) => !used.has(i)) ?? 0;
        await tx`insert into teams (id, code, name, emoji, color, secret) values (${token(6)}, ${code}, ${name}, ${EMOJI[color]}, ${color}, ${token()})`;
        await settleAfter(tx, code, game.state);
        return;
      }
      case "removeTeam":
        await tx`delete from teams where id = ${team().id}`;
        await settleAfter(tx, code, game.state);
        return;
      case "title": {
        const title = clean(b.title, 60);
        if (title) await tx`update games set title = ${title} where code = ${code}`;
        return;
      }
      case "reset":
        await tx`delete from answers where code = ${code}`;
        if (b.teams) await tx`delete from media where code = ${code} and id in (select photo from teams where code = ${code} and photo is not null)`;
        if (b.teams) await tx`delete from teams where code = ${code}`;
        else await tx`update teams set bonus = 0, ready = 0 where code = ${code}`;
        // kolo z vět hráčů se před dalším startem složí znovu
        if (game.rounds.some((r) => r.spare || (r.generated && r.questions.length))) {
          const rounds = fitRounds(game.rounds, 0).map((r) => (r.generated ? { ...r, questions: [] } : r));
          await tx`update games set rounds = ${tx.json(rounds as never)}, rounds_rev = rounds_rev + 1 where code = ${code}`;
        }
        await save({ ...freshState(), seq: game.state.seq + 1, auto: game.state.auto ?? null, limit: game.state.limit, pace: game.state.pace });
        return;
      default:
        throw new HttpError(400, "Neznámý příkaz.");
    }
  });
  return Response.json({ ok: true });
});
