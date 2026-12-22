import { db } from "@/lib/db";

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sql = await db();
  const [m] = await sql`select mime, data from media where id = ${id}`;
  if (!m) return new Response("Nenalezeno", { status: 404 });
  return new Response(new Uint8Array(m.data as Buffer), {
    headers: { "content-type": m.mime as string, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
  });
}
