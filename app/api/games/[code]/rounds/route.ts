import { HttpError, mutate } from "@/lib/db";
import { clean, codeOf, type Ctx, handler, requireHost } from "@/lib/http";
import { settleAfter } from "@/lib/auto";
import type { QType, Question, Round } from "@/lib/types";

const TYPES: QType[] = ["choice", "bool", "text", "closest"];
const id = (v: unknown) => String(v ?? "").replace(/[^\w-]/g, "").slice(0, 40);
const opt = (v: unknown, max: number) => clean(v, max) || undefined;

function parse(input: unknown): Round[] {
  if (!Array.isArray(input) || input.length > 20) throw new HttpError(400, "Otázky se nepodařilo přečíst.");
  const seen = new Set<string>();
  const unique = (v: unknown) => {
    const x = id(v);
    if (!x || seen.has(x)) throw new HttpError(400, "Otázky mají poškozená čísla. Načtěte stránku znovu.");
    seen.add(x);
    return x;
  };
  return input.map((r) => ({
    id: unique(r?.id), title: clean(r?.title, 60), intro: clean(r?.intro, 240),
    seconds: Math.min(600, Math.max(0, Math.round(Number(r?.seconds)) || 0)),
    enabled: !!r?.enabled, tiebreak: r?.tiebreak ? true : undefined, generated: r?.generated ? true : undefined,
    questions: (Array.isArray(r?.questions) ? r.questions.slice(0, 40) : []).map((q: Record<string, unknown>): Question => ({
      id: unique(q?.id), type: TYPES.includes(q?.type as QType) ? (q.type as QType) : "text",
      text: clean(q?.text, 300), answer: clean(q?.answer, 120),
      options: (q?.type === "choice" || q?.type === "text") && Array.isArray(q.options) ? q.options.slice(0, 6).map((o) => clean(o, 80)).filter(Boolean) : undefined,
      accept: Array.isArray(q?.accept) ? q.accept.slice(0, 20).map((o) => clean(o, 80)).filter(Boolean) : undefined,
      note: opt(q?.note, 300), emoji: opt(q?.emoji, 40), image: opt(id(q?.image), 40),
      audio: opt(String(q?.audio ?? "").replace(/[^\w:-]/g, ""), 50), unit: opt(q?.unit, 20),
    })),
  }));
}

export const PUT = handler(async (req, ctx: Ctx) => {
  const code = await codeOf(ctx);
  const body = await req.json().catch(() => ({}));
  const parsed = parse(body.rounds);
  const rev = await mutate(code, async (tx, game) => {
    requireHost(req, game);
    // odložené otázky editor nevidí, úprava kola je nesmí zahodit
    const rounds = parsed.map((r) => ({ ...r, spare: game.rounds.find((x) => x.id === r.id)?.spare }));
    if (body.rev !== game.rounds_rev) throw new HttpError(409, "Otázky mezitím upravil někdo jiný. Načtěte je znovu.");
    const cur = game.state.r;
    if (cur && !rounds.some((r) => r.id === cur && r.questions.length > (game.state.phase === "question" || game.state.phase === "reveal" ? game.state.q : 0)))
      throw new HttpError(409, "Kolo, které se právě hraje, nejde smazat.");
    if (cur && !rounds.find((r) => r.id === cur)!.enabled) throw new HttpError(409, "Kolo, které se právě hraje, nejde vypnout.");
    await tx`update games set rounds = ${tx.json(rounds as never)}, rounds_rev = rounds_rev + 1 where code = ${code}`;
    if (game.state.phase === "lobby") await settleAfter(tx, code, game.state);
    return game.rounds_rev + 1;
  });
  return Response.json({ rev });
});
