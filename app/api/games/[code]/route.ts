import { currentVersion, HttpError, loadGame } from "@/lib/db";
import { codeOf, type Ctx, handler, requireHost, requireTeam } from "@/lib/http";
import { hostView, screenView, teamView } from "@/lib/game";

export const dynamic = "force-dynamic";

export const GET = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const url = new URL(req.url);
  const role = url.searchParams.get("role");
  const version = await currentVersion(code, role === "host");
  if (version === null) throw new HttpError(404, "Tahle hra neexistuje. Zkontrolujte kód.");
  const headers = { "cache-control": "no-store" };
  if (url.searchParams.get("v") === String(version)) return new Response(null, { status: 204, headers });
  const game = await loadGame(code, version);
  if (!game) throw new HttpError(404, "Tahle hra neexistuje. Zkontrolujte kód.");
  if (role === "host") {
    requireHost(req, game);
    return Response.json(hostView(game), { headers });
  }
  if (role === "team") return Response.json(teamView(game, requireTeam(req, game)), { headers });
  return Response.json(screenView(game), { headers });
});
