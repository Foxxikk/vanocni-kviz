import { HttpError, mutate } from "@/lib/db";
import { clean, codeOf, type Ctx, handler, requireHost, token } from "@/lib/http";
import { findProblems, freshState, goNext, goPrev, goTiebreak, MAX_TEAMS } from "@/lib/game";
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
      case "time":
        await save({ ...game.state, deadline: Math.max(Date.now(), game.state.deadline ?? 0) + 30000 });
        return;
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
        return;
      }
      case "removeTeam":
        await tx`delete from teams where id = ${team().id}`;
        return;
      case "title": {
        const title = clean(b.title, 60);
        if (title) await tx`update games set title = ${title} where code = ${code}`;
        return;
      }
      case "reset":
        await tx`delete from answers where code = ${code}`;
        if (b.teams) await tx`delete from teams where code = ${code}`;
        else await tx`update teams set joker = null, bonus = 0 where code = ${code}`;
        await save({ ...freshState(), seq: game.state.seq + 1 });
        return;
      default:
        throw new HttpError(400, "Neznámý příkaz.");
    }
  });
  return Response.json({ ok: true });
});
