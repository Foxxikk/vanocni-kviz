import { db, HttpError } from "@/lib/db";
import { clean, codeOf, type Ctx, handler } from "@/lib/http";
import { REACTIONS } from "@/lib/teams";

/** Reakce na plátno, jen u pořadí a vyhlášení. Bez zámku, na pořadí nezáleží. */
export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const { e } = await req.json().catch(() => ({ e: "" }));
  if (!REACTIONS.includes(e)) throw new HttpError(400, "Tuhle reakci neznáme.");
  const sql = await db();
  await sql`with t as (
      update teams set react_n = react_n + 1, react_e = ${e} where code = ${code} and secret = ${clean(req.headers.get("x-team"), 60)}
        and exists (select 1 from games g where g.code = ${code} and g.state->>'phase' in ('board', 'final')) returning id)
    update games set version = version + 1 where code = ${code} and exists (select 1 from t)`;
  return Response.json({ ok: true });
});
