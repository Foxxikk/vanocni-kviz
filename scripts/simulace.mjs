// Odehraje celý večer přes API: 8 týmů, 30 telefonů, plátno a moderátor.
// Použití: node scripts/simulace.mjs http://localhost:3000
const B = process.argv[2] ?? "http://localhost:3000";
const PHONES = 30, TEAMS = 8;
const stats = { n: 0, err: 0, ms: [] };
async function call(path, { json, headers, method } = {}) {
  const t = performance.now();
  const r = await fetch(B + path, { method: method ?? (json ? "POST" : "GET"), headers: { ...(json ? { "content-type": "application/json" } : {}), ...headers }, body: json && JSON.stringify(json) });
  stats.n++; stats.ms.push(performance.now() - t);
  const d = r.status === 204 ? null : await r.json();
  if (r.status >= 500) stats.err++;
  return { s: r.status, d };
}
const ok = (c, m) => { if (!c) { console.error("CHYBA:", m); process.exitCode = 1; } };
const { d: { code, key } } = await call("/api/games", { json: { title: "Zkouška" } });
const H = { "x-key": key };
const G = `/api/games/${code}`;
const host = async () => (await call(`${G}?role=host`, { headers: H })).d;
ok((await call(`${G}?role=host`, { headers: { "x-key": "spatne" } })).s === 403, "cizí klíč musí dostat 403");
ok((await call(`${G}/host`, { json: { action: "next", seq: 1 }, headers: H })).s === 409, "bez týmů nejde začít");

const teams = [];
await Promise.all(Array.from({ length: TEAMS }, async (_, i) => {
  const r = await call(`${G}/join`, { json: { name: `Tým ${i + 1}`, member: `Kapitán ${i + 1}` } });
  ok(r.s === 200, `založení týmu ${r.s}`);
  teams.push({ id: r.d.teamId, secret: r.d.secret, i, skill: 0.25 + i * 0.09, exp: 0, joker: null });
}));
teams.sort((a, b) => a.i - b.i);
ok((await call(`${G}/join`, { json: { name: "tym 1", member: "x" } })).s === 409, "stejné jméno týmu");
await Promise.all(Array.from({ length: PHONES - TEAMS }, (_, i) => call(`${G}/join`, { json: { secret: teams[i % TEAMS].secret, member: `Hráč ${i}` } })));

let live = true;
const poll = async (role, every, headers) => { let v = null; while (live) { const { d } = await call(`${G}?role=${role}${v ? `&v=${v}` : ""}`, { headers }); if (d) { v = d.v; if (role === "team" || role === "screen") leak(d, role); } await new Promise((r) => setTimeout(r, every)); } };
let truth = new Map();
function leak(d, role) {
  // správná odpověď nesmí odejít hráčům ani na plátno dřív než při odhalení
  if (["question", "lastcall", "marking"].includes(d.phase)) {
    ok(!d.reveal, "plátno zná odpověď předčasně");
    for (const q of d.questions ?? []) ok(!q.result, "telefon zná výsledek předčasně");
    ok(!JSON.stringify(d).includes('"answer"'), `pole answer uniklo (${role})`);
  }
}
const loops = [poll("screen", 850), poll("host", 1000, H), ...Array.from({ length: PHONES }, (_, i) => poll("team", 1300, { "x-team": teams[i % TEAMS].secret }))];

const num = (s) => Number(String(s).replace(",", "."));
let v = await host(), steps = 0, late = 0;
const next = async () => { const r = await call(`${G}/host`, { json: { action: "next", seq: v.seq }, headers: H }); ok(r.s === 200, `next ${r.s} ${JSON.stringify(r.d)}`); v = await host(); steps++; };
while (v.hasNext) {
  const seq = v.seq;
  // dvojklik: druhý požadavek se stejným seq musí server odmítnout
  if (steps % 7 === 3) { const [a, b] = await Promise.all([1, 2].map(() => call(`${G}/host`, { json: { action: "next", seq }, headers: H }))); ok([a.s, b.s].sort().join() === "200,409", `dvojklik ${a.s},${b.s}`); v = await host(); steps++; }
  else await next();
  const round = v.rounds.find((r) => r.id === v.round?.id);
  if (v.phase === "intro") {
    const t = teams[v.roundNo - 1];
    if (t) { const r = await call(`${G}/joker`, { json: { on: true }, headers: { "x-team": t.secret } }); ok(r.s === 200, "žolík"); t.joker = round.id; ok((await call(`${G}/host`, { json: { action: "nesmysl" }, headers: H })).s === 400, "neznámý příkaz"); }
  }
  if (v.phase === "question") {
    const q = round.questions[v.q];
    truth.set(q.id, q);
    await Promise.all(teams.map(async (t) => {
      const good = ((t.i * 7 + v.q * 5 + v.roundNo * 3) % 10) / 10 < t.skill;
      let value = q.type === "closest" ? String(Math.round(num(q.answer) * (1 + (t.i - 3) * 0.05) + t.i)) : good ? (q.type === "text" ? q.answer.toUpperCase() : q.answer) : q.type === "choice" ? q.options.find((o) => o !== q.answer) : q.type === "bool" ? (q.answer === "ano" ? "ne" : "ano") : "nevíme";
      const r = await call(`${G}/answer`, { json: { qid: q.id, value, by: "bot" }, headers: { "x-team": t.secret } });
      ok(r.s === 200, `odpověď ${r.s} ${JSON.stringify(r.d)}`);
      (t.ans ??= {})[q.id] = value;
      if (q.type !== "closest" && good) t.exp += t.joker === round.id ? 2 : 1;
    }));
    if (q.type === "closest" && !round.tiebreak) {
      const d = teams.map((t) => ({ t, d: Math.abs(num(t.ans[q.id]) - num(q.answer)) }));
      for (const x of d) { const better = new Set(d.filter((y) => y.d < x.d).map((y) => y.d + ":" + y.t.id)).size; x.t.exp += Math.max(0, 3 - better) * (x.t.joker === round.id ? 2 : 1); }
    }
    const future = round.questions[v.q + 1];
    if (future) ok((await call(`${G}/answer`, { json: { qid: future.id, value: "x" }, headers: { "x-team": teams[0].secret } })).s === 409, "odpověď na budoucí otázku");
  }
  if (v.phase === "marking") { const r = await call(`${G}/answer`, { json: { qid: round.questions[0].id, value: "pozdě" }, headers: { "x-team": teams[0].secret } }); ok(r.s === 409, "pozdní odpověď musí odmítnout"); late++; }
}
await new Promise((r) => setTimeout(r, 1500));
live = false;
await Promise.all(loops);
for (const t of teams) { const got = v.board.find((b) => b.teamId === t.id).total; ok(got === t.exp, `Tým ${t.i + 1}: aplikace ${got}, přepočet ${t.exp}`); }
stats.ms.sort((a, b) => a - b);
console.log({ code, kroku: steps, kol: late, pozadavku: stats.n, chyb5xx: stats.err, medianMs: Math.round(stats.ms[stats.ms.length >> 1]), p95Ms: Math.round(stats.ms[Math.floor(stats.ms.length * 0.95)]), poradi: v.board.map((b) => `${b.rank}. ${v.teams.find((t) => t.id === b.teamId).name} ${b.total}`).join(" | ") });
