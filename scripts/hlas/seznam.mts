// Vypíše všechny texty, které má moderátorka umět: node --experimental-strip-types scripts/hlas/seznam.mts > seznam.json
import { registerHooks } from "node:module";
registerHooks({ resolve: (s, c, n) => n(s.startsWith("./") && !/\.\w+$/.test(s) ? `${s}.ts` : s, c) });
const { LINES, QUIPS, MAX_SPOKEN_POINTS, MAX_SPOKEN_ROUND, clipKey } = await import("../../lib/hlas.ts");
const { defaultRounds } = await import("../../lib/questions.ts");
const texts: string[] = Object.values(LINES).filter((x): x is string => typeof x === "string");
texts.push(...Object.values(QUIPS).flat());
for (let n = 1; n <= MAX_SPOKEN_ROUND; n++) texts.push(LINES.round(n), LINES.board(n));
for (const r of defaultRounds()) {
  if (!r.enabled && !r.generated) continue;
  if (!r.tiebreak) texts.push(LINES.intro(r.title, r.intro), LINES.best(r.title));
  for (const q of r.questions) {
    const answer = q.type === "bool" ? (q.answer === "ano" ? "Pravda" : "Lež") : q.type === "closest" ? `${q.answer}${q.unit ? ` ${q.unit}` : ""}` : q.answer;
    // psaná varianta téže otázky se čte bez možností
    if (!q.audio) texts.push(LINES.question(q.type, q.text, q.options), ...(q.accept ? [LINES.question("text", q.text)] : []));
    texts.push(LINES.answer(q.type, answer, q.note));
  }
}
for (let n = 1; n <= MAX_SPOKEN_POINTS; n++) texts.push(LINES.points(n));
const keys = new Map(texts.map((t) => [clipKey(t), t]));
console.log(JSON.stringify([...keys].map(([key, text]) => ({ key, text })), null, 1));
