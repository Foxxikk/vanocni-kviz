// Auto mod: tři týmy, krátký kvíz a nikdo neřídí hru. node scripts/simulace-auto.mjs http://localhost:3000
const B = process.argv[2] ?? "http://localhost:3000";
const call = async (p, { json, headers, method } = {}) => {
  const r = await fetch(B + p, { method: method ?? (json ? "POST" : "GET"), headers: { ...(json ? { "content-type": "application/json" } : {}), ...headers }, body: json && JSON.stringify(json) });
  return { s: r.status, d: r.status === 204 ? null : await r.json() };
};
const ok = (c, m) => { console.log(c ? "ok    " : "CHYBA ", m); if (!c) process.exitCode = 1; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const { d: { code, key } } = await call("/api/games", { json: { auto: true, expect: 3 } });
const G = `/api/games/${code}`, H = { "x-key": key };
const host = async () => (await call(`${G}?role=host`, { headers: H })).d;
let v = await host();
ok(v.auto?.expect === 3 && v.auto.voice, "kvíz vznikl v auto modu");
const short = v.rounds.filter((r) => ["doma", "svet", "pravda", "rozstrel"].includes(r.id)).map((r) => ({ ...r, questions: r.questions.slice(0, 2) }));
await call(`${G}/rounds`, { method: "PUT", json: { rounds: short, rev: v.roundsRev }, headers: H });
await call(`${G}/host`, { json: { action: "auto", on: true, expect: 3, pause: 5, voice: true }, headers: H });
const teams = [];
for (const n of ["A", "B", "C"]) {
  if (n === "C") { v = await host(); ok(v.nextAt === null, "dva týmy ze tří: neodpočítává se"); }
  teams.push({ n, h: { "x-team": (await call(`${G}/join`, { json: { name: `Tým ${n}`, member: n } })).d.secret } });
}
v = await host();
ok(v.nextAt - v.now > 80000, `tři týmy: start za ${Math.round((v.nextAt - v.now) / 1000)} s`);
for (const t of teams) await call(`${G}/ready`, { json: { seq: v.seq }, headers: t.h });
v = await host();
ok(v.nextAt - v.now <= 10000, `všichni připravení: start za ${Math.round((v.nextAt - v.now) / 1000)} s`);
const log = [], t0 = Date.now();
let last = "", held = false, tie = false;
while (Date.now() - t0 < 560000) {
  // hodiny pohánějí jen dotazy telefonů a plátna, víc najednou schválně závodí o stejný krok
  const all = await Promise.all([call(`${G}?role=screen`), ...teams.map((t) => call(`${G}?role=team`, { headers: t.h }))]);
  if (all.some((r) => r.s >= 500)) ok(false, "chyba serveru");
  const s = all[0].d, k = `${s.phase}:${s.round?.id ?? ""}:${s.q}`;
  if (k !== last) {
    log.push(`${Math.round((Date.now() - t0) / 1000)}s ${k}`);
    last = k;
    v = await host();
    const r = v.rounds.find((x) => x.id === s.round?.id);
    if (s.round?.tiebreak) tie = true;
    if (s.phase === "intro" || s.phase === "lastcall" || s.isBreak) {
      if (s.isBreak) ok(s.nextAt - s.now > 200000, "v polovině je přestávka");
      for (const t of teams) await call(`${G}/ready`, { json: { seq: s.seq }, headers: t.h });
    }
    if (s.phase === "question") {
      const q = r.questions[s.q];
      if (!held) {
        held = true;
        await call(`${G}/host`, { json: { action: "hold" }, headers: H });
        const a = (await call(`${G}?role=screen`)).d;
        await wait(1500);
        ok(a.held && a.nextAt === null, "pauza zastaví hodiny");
        await call(`${G}/host`, { json: { action: "resume" }, headers: H });
      }
      for (const [i, t] of teams.entries()) await call(`${G}/answer`, { json: { qid: q.id, value: s.round.tiebreak ? String(900 + i * 60) : i === 2 && s.q ? "" : q.answer, sent: true, by: t.n }, headers: t.h });
      const w = (await call(`${G}?role=screen`)).d;
      if (w.seq === s.seq) ok(w.deadline - w.now < 25000, `odpověděli všichni, čeká se jen na dočtení, ${((w.deadline - w.now) / 1000).toFixed(1)} s`);
    }
    if (s.phase === "final" && s.nextAt === null) break;
  }
  await wait(400);
}
v = await host();
console.log(log.join("  "));
ok(tie, "shoda bodů spustila rozstřel sama");
ok(v.phase === "final" && v.shownRanks.includes(1) && !v.hasNext, "hra sama došla k vítězi");
const p = v.board.map((b) => `${b.rank}. ${v.teams.find((t) => t.id === b.teamId).name} ${b.total}`).join(" | ");
ok(p === "1. Tým B 6 | 2. Tým A 6 | 3. Tým C 3", p);
