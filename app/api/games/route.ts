import { db, HttpError } from "@/lib/db";
import { clean, handler, sha, token } from "@/lib/http";
import { freshState } from "@/lib/game";
import { DEFAULT_TITLE, defaultRounds } from "@/lib/questions";

const LETTERS = "ABCDEFGHJKLMNPRSTUVXYZ";

export const POST = handler(async (req) => {
  const body = await req.json().catch(() => ({}));
  const title = clean(body.title, 60) || DEFAULT_TITLE;
  const state = freshState();
  if (body.auto) state.auto = { expect: Math.min(12, Math.max(1, Math.round(Number(body.expect)) || 4)), pause: 5, voice: true };
  if (body.trial) Object.assign(state, { limit: 3, pace: 0.7, auto: { expect: 4, pause: 1, voice: true } });
  const sql = await db();
  const [{ n }] = await sql`select count(*)::int as n from games where created_at > now() - interval '1 hour'`;
  if (n >= 30) throw new HttpError(429, "Za poslední hodinu vzniklo moc kvízů. Zkuste to za chvíli.");
  const key = token();
  for (let i = 0; i < 6; i++) {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => LETTERS[b % LETTERS.length]).join("");
    const rows = await sql`insert into games (code, title, key_hash, rounds, state)
      values (${code}, ${title}, ${sha(key)}, ${sql.json(defaultRounds() as never)}, ${sql.json(state as never)})
      on conflict do nothing returning code`;
    if (rows.length) return Response.json({ code, key });
  }
  throw new HttpError(503, "Nepodařilo se najít volný kód. Zkuste to znovu.");
});
