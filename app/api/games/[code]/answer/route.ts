import { HttpError, mutate } from "@/lib/db";
import { clean, codeOf, type Ctx, handler, requireTeam } from "@/lib/http";
import { settleAfter } from "@/lib/auto";
import { openQuestions } from "@/lib/game";

export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const body = await req.json().catch(() => ({}));
  const value = clean(body.value, 120);
  await mutate(code, async (tx, game) => {
    const team = requireTeam(req, game);
    const q = openQuestions(game).find((x) => x.id === body.qid);
    if (!q) throw new HttpError(409, "Odpovědi už jsou uzavřené.");
    if (q.type === "choice" && value && !q.options?.includes(value)) throw new HttpError(400, "Tahle možnost tu není.");
    if (q.type === "bool" && value && value !== "ano" && value !== "ne") throw new HttpError(400, "Vyberte pravdu, nebo lež.");
    const { phase, r, q: at, at: from } = game.state;
    const now = phase === "question" && from && game.rounds.find((x) => x.id === r)?.questions[at]?.id === q.id;
    await tx`insert into answers (code, team_id, qid, value, by_name, ms, sent) values (${code}, ${team.id}, ${q.id}, ${value}, ${clean(body.by, 20)}, ${now ? Date.now() - from : null}, ${!!body.sent})
      on conflict (team_id, qid) do update set value = excluded.value, by_name = excluded.by_name, override = null, ms = case when answers.value = excluded.value then answers.ms else excluded.ms end, sent = answers.sent or excluded.sent, updated_at = now()`;
    if (body.sent) await settleAfter(tx, code, game.state);
  });
  return Response.json({ ok: true });
});
