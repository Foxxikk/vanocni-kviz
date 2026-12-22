import { HttpError, mutate } from "@/lib/db";
import { clean, codeOf, type Ctx, handler, requireTeam } from "@/lib/http";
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
    await tx`insert into answers (code, team_id, qid, value, by_name) values (${code}, ${team.id}, ${q.id}, ${value}, ${clean(body.by, 20)})
      on conflict (team_id, qid) do update set value = excluded.value, by_name = excluded.by_name, override = null, updated_at = now()`;
  });
  return Response.json({ ok: true });
});
