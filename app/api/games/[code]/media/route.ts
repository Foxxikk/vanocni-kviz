import { db, HttpError, loadGame } from "@/lib/db";
import { codeOf, type Ctx, handler, requireHost, token } from "@/lib/http";

const OK = /^(image\/(jpeg|png|webp|gif)|audio\/(mpeg|mp4|aac|ogg|wav|x-m4a|webm))$/;

export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const game = await loadGame(code);
  if (!game) throw new HttpError(404, "Tahle hra neexistuje.");
  requireHost(req, game);
  const mime = (req.headers.get("content-type") ?? "").split(";")[0].replace("audio/mp3", "audio/mpeg");
  if (!OK.test(mime)) throw new HttpError(415, "Nahrajte obrázek (JPG, PNG, WebP) nebo zvuk (MP3, M4A, WAV, OGG).");
  const data = Buffer.from(await req.arrayBuffer());
  if (!data.length || data.length > 4_000_000) throw new HttpError(413, "Soubor je moc velký, vejde se nejvýš 4 MB.");
  const sql = await db();
  const [{ n }] = await sql`select count(*)::int as n from media where code = ${code}`;
  if (n >= 120) throw new HttpError(409, "Víc než 120 souborů se do jednoho kvízu nevejde.");
  const id = token(9);
  await sql`insert into media (id, code, mime, data) values (${id}, ${code}, ${mime}, ${data})`;
  return Response.json({ id });
});
