import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { HttpError } from "./db";
import type { GameData, TeamRow } from "./types";

export const token = (n = 18) => randomBytes(n).toString("base64url");
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function requireHost(req: Request, game: GameData) {
  if (!same(sha(req.headers.get("x-key") ?? ""), game.key_hash)) throw new HttpError(403, "Tenhle odkaz moderátora neplatí.");
}

export function requireTeam(req: Request, game: GameData): TeamRow {
  const s = req.headers.get("x-team") ?? "";
  const team = game.teams.find((t) => same(t.secret, s));
  if (!team) throw new HttpError(401, "Tým už ve hře není. Připojte se znovu.");
  return team;
}

export const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, max);

export function handler<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "Něco se pokazilo na serveru. Zkuste to znovu." }, { status: 500 });
    }
  };
}

export type Ctx = { params: Promise<{ code: string }> };
export const codeOf = async (ctx: Ctx) => (await ctx.params).code.toUpperCase().slice(0, 8);
