import { HttpError, mutate } from "@/lib/db";
import { clean, codeOf, type Ctx, handler, requireTeam } from "@/lib/http";
import { PROMPTS } from "@/lib/notes";

/** Věta hráče do kola „Kdo to napsal?“. Jde psát a měnit jen před startem. */
export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const b = await req.json().catch(() => ({}));
  const text = clean(b.text, 90).replace(/[„“"]/g, "");
  const prompt = Math.round(Number(b.prompt));
  if (!text) throw new HttpError(400, "Napište aspoň pár slov.");
  if (!PROMPTS[prompt]) throw new HttpError(400, "Tuhle větu neznáme. Načtěte stránku znovu.");
  await mutate(code, async (tx, game) => {
    const team = requireTeam(req, game);
    if (game.state.phase !== "lobby") throw new HttpError(409, "Kvíz už začal, další věty se nepřijímají.");
    const member = team.members.find((m) => m === clean(b.member, 20));
    if (!member) throw new HttpError(409, "Tohle jméno v týmu není. Připojte se znovu.");
    await tx`insert into notes (code, team_id, member, prompt, text) values (${code}, ${team.id}, ${member}, ${prompt}, ${text})
      on conflict (team_id, member) do update set prompt = excluded.prompt, text = excluded.text`;
  });
  return Response.json({ ok: true });
});
