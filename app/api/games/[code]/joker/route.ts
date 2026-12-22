import { HttpError, mutate } from "@/lib/db";
import { settleAfter } from "@/lib/auto";
import { codeOf, type Ctx, handler, requireTeam } from "@/lib/http";

export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const { on } = await req.json().catch(() => ({ on: false }));
  await mutate(code, async (tx, game) => {
    const team = requireTeam(req, game);
    const { phase, r } = game.state;
    if (phase !== "intro" || !r) throw new HttpError(409, "Žolíka jde vsadit jen před začátkem kola.");
    if (team.joker && team.joker !== r) throw new HttpError(409, "Žolíka už jste použili.");
    await tx`update teams set joker = ${on ? r : null} where id = ${team.id}`;
    await settleAfter(tx, code, game.state);
  });
  return Response.json({ ok: true });
});
