import { HttpError, mutate } from "@/lib/db";
import { clean, codeOf, type Ctx, handler, token } from "@/lib/http";
import { settleAfter } from "@/lib/auto";
import { MAX_TEAMS } from "@/lib/game";
import { EMOJI } from "@/lib/teams";
import { norm } from "@/lib/judge";

export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const body = await req.json().catch(() => ({}));
  const member = clean(body.member, 20);
  if (!member) throw new HttpError(400, "Napište svoje jméno.");
  const out = await mutate(code, async (tx, game) => {
    const existing = body.secret
      ? game.teams.find((t) => t.secret === body.secret)
      : game.teams.find((t) => t.id === body.teamId);
    if (body.secret || body.teamId) {
      if (!existing) throw new HttpError(404, "Tenhle tým už ve hře není.");
      const members = [...new Set([...existing.members, member])].slice(0, 12);
      await tx`update teams set members = ${tx.json(members)} where id = ${existing.id}`;
      return { teamId: existing.id, secret: existing.secret };
    }
    const name = clean(body.name, 24);
    if (!name) throw new HttpError(400, "Vymyslete jméno týmu.");
    if (game.teams.length >= MAX_TEAMS) throw new HttpError(409, `Víc než ${MAX_TEAMS} týmů se nevejde. Přidejte se k některému z nich.`);
    if (game.teams.some((t) => norm(t.name) === norm(name))) throw new HttpError(409, "Tým s tímhle jménem už hraje. Přidejte se k němu, nebo zvolte jiné jméno.");
    const used = new Set(game.teams.map((t) => t.color));
    const color = Array.from({ length: MAX_TEAMS }, (_, i) => i).find((i) => !used.has(i)) ?? 0;
    // dva týmy se stejnou vlajkou by na plátně nešly rozeznat
    const flags = new Set(game.teams.map((t) => t.emoji));
    const emoji = EMOJI.includes(body.emoji) && !flags.has(body.emoji) ? body.emoji : EMOJI.find((e) => !flags.has(e)) ?? EMOJI[0];
    const id = token(6);
    const secret = token();
    await tx`insert into teams (id, code, name, emoji, color, secret, members) values (${id}, ${code}, ${name}, ${emoji}, ${color}, ${secret}, ${tx.json([member])})`;
    await settleAfter(tx, code, game.state);
    return { teamId: id, secret };
  });
  return Response.json(out);
});
