import { db, HttpError, mutate } from "@/lib/db";
import { codeOf, type Ctx, handler, requireTeam, token } from "@/lib/http";

/** Fotka týmu z telefonu. Nová nahradí starou, takže jich v databázi nepřibývá. */
export const POST = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  if (!(req.headers.get("content-type") ?? "").startsWith("image/jpeg")) throw new HttpError(415, "Fotku se nepodařilo přečíst.");
  const data = Buffer.from(await req.arrayBuffer());
  if (data[0] !== 0xff || data[1] !== 0xd8 || data.length > 600_000) throw new HttpError(413, "Fotku se nepodařilo přečíst.");
  await db();
  const id = token(9);
  await mutate(code, async (tx, game) => {
    const team = requireTeam(req, game);
    if (team.photo) await tx`delete from media where id = ${team.photo} and code = ${code}`;
    await tx`insert into media (id, code, mime, data) values (${id}, ${code}, 'image/jpeg', ${data})`;
    await tx`update teams set photo = ${id} where id = ${team.id}`;
  });
  return Response.json({ id });
});
