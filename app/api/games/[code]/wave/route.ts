import { db } from "@/lib/db";
import { clean, codeOf, type Ctx, handler } from "@/lib/http";

/** Klepnutí v přístavu rozhoupe loďku na plátně. Bez zámku, na pořadí nezáleží. */
export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const sql = await db();
  await sql`with t as (
      update teams set wave = wave + 1 where code = ${code} and secret = ${clean(req.headers.get("x-team"), 60)}
        and exists (select 1 from games g where g.code = ${code} and g.state->>'phase' = 'lobby') returning id)
    update games set version = version + 1 where code = ${code} and exists (select 1 from t)`;
  return Response.json({ ok: true });
});
