import { settleAfter } from "@/lib/auto";
import { mutate } from "@/lib/db";
import { codeOf, type Ctx, handler, requireTeam } from "@/lib/http";

/** Tým potvrdí, že je připravený jít dál. Platí jen pro krok, který právě běží. */
export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const { seq } = await req.json().catch(() => ({ seq: 0 }));
  await mutate(code, async (tx, game) => {
    const team = requireTeam(req, game);
    if (seq !== game.state.seq) return;
    await tx`update teams set ready = ${seq} where id = ${team.id}`;
    await settleAfter(tx, code, game.state);
  });
  return Response.json({ ok: true });
});
