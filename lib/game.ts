import { script } from "./hlas";
import { parseNumber, textMatches } from "./judge";
import type {
  Award, BaseView, BoardRow, Summary, GameData, GameState, HostView, Phase, PublicQuestion, Question, Reveal, Round, ScreenView, TeamRow, TeamView,
} from "./types";

export const LASTCALL_SECONDS = 60;
const GRACE_MS = 2500;
export const MAX_TEAMS = 12;

export const freshState = (): GameState => ({
  phase: "lobby", r: null, q: 0, seq: 1, deadline: null, play: 0, done: [], revealed: [], auto: null, nextAt: null, held: null,
});

export const mainRounds = (rounds: Round[]) => rounds.filter((r) => r.enabled && !r.tiebreak && r.questions.length > 0);
export const tieRound = (rounds: Round[]) => rounds.find((r) => r.tiebreak && r.enabled && r.questions.length > 0) ?? null;

/** Vrátí odložené otázky a znovu zkrátí kola na zvolenou délku. */
export function fitRounds(rounds: Round[], limit: number): Round[] {
  return rounds.map((r) => {
    const all = [...r.questions, ...(r.spare ?? [])];
    if (r.tiebreak || !limit || all.length <= limit) return { ...r, questions: all, spare: undefined };
    return { ...r, questions: all.slice(0, limit), spare: all.slice(limit) };
  });
}

type Step = { phase: Phase; r: string | null; q: number };

/** Po posledním kole se pořadí neukazuje, aby zbylo napětí na vyhlášení. */
function roundSteps(r: Round, last: boolean): Step[] {
  const s: Step[] = r.tiebreak ? [] : [{ phase: "intro", r: r.id, q: 0 }];
  r.questions.forEach((_, q) => s.push({ phase: "question", r: r.id, q }));
  if (!r.tiebreak) s.push({ phase: "lastcall", r: r.id, q: 0 });
  s.push({ phase: "marking", r: r.id, q: 0 });
  r.questions.forEach((_, q) => s.push({ phase: "reveal", r: r.id, q }));
  if (!r.tiebreak && !last) s.push({ phase: "board", r: r.id, q: 0 });
  return s;
}

function steps(g: GameData): Step[] {
  const main = mainRounds(g.rounds);
  const tie = tieRound(g.rounds);
  const inTie = tie && (g.state.r === tie.id || g.state.done.includes(tie.id));
  const finals = finalRanks(g).length;
  return [
    { phase: "lobby", r: null, q: 0 },
    ...main.flatMap((r, i) => roundSteps(r, i === main.length - 1)),
    ...(inTie ? roundSteps(tie, true) : []),
    ...Array.from({ length: finals + 1 }, (_, q): Step => ({ phase: "final", r: null, q })),
  ];
}

function indexOf(list: Step[], s: GameState) {
  return list.findIndex((x) => x.phase === s.phase && x.r === s.r && x.q === s.q);
}

function enter(g: GameData, step: Step): GameState {
  const s = g.state;
  const next: GameState = { ...s, ...step, seq: s.seq + 1, at: Date.now(), deadline: null, play: 0, done: [...s.done], revealed: [...s.revealed] };
  const round = g.rounds.find((r) => r.id === step.r);
  if (step.phase === "question" && round && round.seconds > 0) next.deadline = Date.now() + round.seconds * (s.pace ?? 1) * 1000;
  if (step.phase === "lastcall") next.deadline = Date.now() + LASTCALL_SECONDS * 1000;
  if (step.phase === "reveal" && step.r && !next.revealed.includes(step.r)) next.revealed.push(step.r);
  if (step.r && (step.phase === "board" || (round?.tiebreak && step.phase === "reveal")) && !next.done.includes(step.r)) next.done.push(step.r);
  if (step.phase === "final") for (const r of mainRounds(g.rounds)) if (!next.done.includes(r.id)) next.done.push(r.id);
  schedule(g, next);
  return next;
}

/** Jak dlouho trvá text přečíst nahlas, podle délky skutečných nahrávek i s písmeny možností. */
const readMs = (...parts: (string | undefined)[]) => (parts.join(" ").length / 10) * 1000 + parts.length * 700;

/** Přestávka je při pořadí po prostředním kole. */
function breakHere(g: GameData, s: GameState): boolean {
  const main = mainRounds(g.rounds);
  return !!s.auto?.pause && s.phase === "board" && main.length >= 3 && main[Math.ceil(main.length / 2) - 1]?.id === s.r;
}

/** Auto mod: naplánuje, kdy se z téhle fáze jde dál. Bez auto modu jen uklidí. */
export function schedule(g: GameData, s: GameState) {
  s.nextAt = null;
  s.held = null;
  if (!s.auto) return;
  const now = Date.now();
  const round = g.rounds.find((r) => r.id === s.r);
  const q = round?.questions[s.q];
  switch (s.phase) {
    case "lobby": {
      settle(g, s);
      return;
    }
    case "intro":
      s.nextAt = now + 9000 + readMs(round?.title, round?.intro);
      return;
    case "question":
      s.deadline = now + (round?.seconds || 45) * (s.pace ?? 1) * 1000 + (q?.audio ? 0 : readMs(q?.text, ...(q?.type === "choice" ? q.options ?? [] : [])));
      s.nextAt = s.deadline + 1500;
      if (q?.audio) s.play = 1;
      return;
    case "lastcall":
      s.nextAt = s.deadline! + 3000;
      return;
    case "marking":
      s.nextAt = now + 6000;
      return;
    case "reveal":
      s.nextAt = now + 9500 + readMs(q?.answer, q?.note);
      return;
    case "board":
      s.nextAt = now + (breakHere(g, s) ? s.auto.pause * 60000 : 18000);
      return;
    case "final":
      s.nextAt = s.q >= finalRanks({ ...g, state: s }).length ? null : now + (s.q ? 15000 : 14000);
  }
}

export function readyTeams(g: GameData, s: GameState = g.state): string[] {
  const q = s.phase === "question" ? g.rounds.find((r) => r.id === s.r)?.questions[s.q] : null;
  return g.teams
    .filter((t) => (q ? g.answers.some((a) => a.team_id === t.id && a.qid === q.id && a.sent) : t.ready === s.seq))
    .map((t) => t.id);
}

/** Kdy moderátorka nejspíš domluví. Dřív se dál nejde, ať jí hra neskáče do řeči. */
function talkEnds(g: GameData, s: GameState): number {
  if (!s.auto?.voice || !s.at) return 0;
  const { cur, ...view } = base({ ...g, state: s });
  const lines = script({ ...view, board: s.phase === "board" ? computeBoard(g) : [], question: cur?.questions[s.q] ?? null, reveal: null, shownRanks: [], summaries: [] });
  return lines.length ? s.at + 2400 + lines.reduce((ms, l) => ms + l.length * 100 + 1200, 0) : 0;
}

/** Když jsou všichni hotoví, nečeká se na konec časovače. Mění předaný stav, vrací, jestli se něco změnilo. */
export function settle(g: GameData, s: GameState): boolean {
  if (!s.auto || s.held) return false;
  const now = Date.now();
  const before = `${s.nextAt}:${s.deadline}`;
  const all = g.teams.length > 0 && readyTeams(g, s).length === g.teams.length;
  const talk = all && s.phase !== "lobby" ? talkEnds(g, s) : 0;
  const sooner = (ms: number) => {
    if (s.nextAt) s.nextAt = Math.min(s.nextAt, Math.max(talk, now + ms));
  };
  if (s.phase === "lobby") {
    if (g.teams.length < s.auto.expect || findProblems(g.rounds).length || !mainRounds(g.rounds).length) s.nextAt = null;
    else {
      s.nextAt ??= now + 90000;
      if (all) sooner(10000);
      // kdo se připojil na poslední chvíli, dostane čas se rozkoukat
      else if (s.nextAt < now + 30000) s.nextAt = now + 30000;
    }
  } else if (all) {
    if (s.phase === "intro") sooner(2500);
    if (s.phase === "board" && breakHere(g, s)) sooner(5000);
    if ((s.phase === "question" || s.phase === "lastcall") && s.deadline) {
      s.deadline = Math.min(s.deadline, Math.max(talk, now + (s.phase === "question" ? 3500 : 1500)));
      s.nextAt = Math.min(s.nextAt ?? Infinity, s.deadline + 1500);
    }
  }
  return before !== `${s.nextAt}:${s.deadline}`;
}

/** Další krok v auto modu, včetně rozstřelu při shodě na stupních vítězů. */
export function autoNext(g: GameData): GameState | null {
  if (needsTiebreak(g)) return goTiebreak(g);
  if (g.state.phase === "lobby" && (!g.teams.length || findProblems(g.rounds).length)) return null;
  return goNext(g);
}

function needsTiebreak(g: GameData): boolean {
  const tie = tieRound(g.rounds);
  if (!tie || g.state.done.includes(tie.id) || g.state.phase !== "final" || g.state.q !== 0) return false;
  const top = computeBoard(g).filter((r) => r.rank <= 3).map((r) => r.rank);
  return new Set(top).size < top.length;
}

export function goNext(g: GameData): GameState | null {
  const list = steps(g);
  const i = indexOf(list, g.state);
  if (i < 0) return enter(g, { phase: "lobby", r: null, q: 0 });
  return list[i + 1] ? enter(g, list[i + 1]) : null;
}

export function goPrev(g: GameData): GameState | null {
  const list = steps(g);
  const i = indexOf(list, g.state);
  return i > 0 ? enter(g, list[i - 1]) : null;
}

export function goTiebreak(g: GameData): GameState | null {
  const tie = tieRound(g.rounds);
  if (!tie || g.state.phase !== "final" || g.state.q !== 0 || g.state.done.includes(tie.id)) return null;
  return enter(g, { phase: "question", r: tie.id, q: 0 });
}

/** Které otázky teď tým smí vyplňovat. */
export function openQuestions(g: GameData): Question[] {
  const { phase, r, q, revealed, deadline } = g.state;
  const round = g.rounds.find((x) => x.id === r);
  if (!round || revealed.includes(round.id)) return [];
  if (phase === "question") return round.questions.slice(0, q + 1);
  if (phase === "lastcall") return deadline && Date.now() > deadline + GRACE_MS ? [] : round.questions;
  return [];
}

export function autoCorrect(q: Question, value: string): boolean {
  if (!value.trim()) return false;
  if (q.type === "text") return textMatches(value, [q.answer, ...(q.accept ?? [])]);
  return value === q.answer;
}

/** Body za jednu otázku: 1 za správnou, u odhadů 3–2–1 podle blízkosti (shodné vzdálenosti berou stejně). */
export function scoreQuestion(g: GameData, q: Question) {
  const rows = g.answers.filter((a) => a.qid === q.id && a.value.trim());
  const out = new Map<string, { value: string; by: string; auto: boolean; ok: boolean; points: number; override: boolean | null }>();
  if (q.type === "closest") {
    const target = parseNumber(q.answer);
    const list = rows
      .map((a) => ({ a, n: parseNumber(a.value) }))
      .map(({ a, n }) => ({ a, d: n === null || target === null || a.override === false ? Infinity : Math.abs(n - target) }));
    for (const { a, d } of list) {
      const better = new Set(list.filter((x) => x.d < d).map((x) => x.a.team_id)).size;
      const points = d === Infinity ? 0 : Math.max(0, 3 - better);
      out.set(a.team_id, { value: a.value, by: a.by_name, auto: points > 0, ok: points > 0, points, override: a.override });
    }
    return out;
  }
  for (const a of rows) {
    const auto = autoCorrect(q, a.value);
    const ok = a.override ?? auto;
    out.set(a.team_id, { value: a.value, by: a.by_name, auto, ok, points: ok ? 1 : 0, override: a.override });
  }
  return out;
}

function roundPoints(g: GameData, round: Round) {
  const sum = new Map<string, number>();
  for (const q of round.questions) for (const [t, r] of scoreQuestion(g, q)) sum.set(t, (sum.get(t) ?? 0) + r.points);
  return sum;
}

export function computeBoard(g: GameData): BoardRow[] {
  const done = g.rounds.filter((r) => g.state.done.includes(r.id) && !r.tiebreak);
  const last = g.state.phase === "board" ? g.state.r : null;
  const tie = tieRound(g.rounds);
  const tieQ = tie && g.state.done.includes(tie.id) ? tie.questions[0] : null;
  const target = tieQ ? parseNumber(tieQ.answer) : null;
  const dist = (t: TeamRow) => {
    if (!tieQ || target === null) return 0;
    const n = parseNumber(g.answers.find((a) => a.team_id === t.id && a.qid === tieQ.id)?.value ?? "");
    return n === null ? Number.MAX_VALUE : Math.abs(n - target);
  };
  const perRound = done.map((r) => ({ r, pts: roundPoints(g, r) }));
  const rows = g.teams.map((t) => {
    let total = t.bonus;
    let gained = 0;
    for (const { r, pts } of perRound) {
      const p = pts.get(t.id) ?? 0;
      total += p;
      if (r.id === last) gained = p;
    }
    return { teamId: t.id, total, gained, before: total - gained, move: 0, rank: 0, d: dist(t) };
  });
  rows.sort((a, b) => b.total - a.total || a.d - b.d);
  rows.forEach((r, i) => {
    const p = rows[i - 1];
    r.rank = p && p.total === r.total && p.d === r.d ? p.rank : i + 1;
  });
  // po prvním kole není s čím srovnávat
  if (last && done.length > 1) for (const r of rows) r.move = 1 + rows.filter((x) => x.before > r.before).length - r.rank;
  return rows.map(({ d: _d, ...r }) => r);
}

/** V čem byl který tým silný. */
function summarize(g: GameData): Summary[] {
  const rounds = mainRounds(g.rounds).filter((r) => g.state.done.includes(r.id));
  const scored = rounds.map((r) => ({ r, qs: r.questions.map((q) => ({ q, s: scoreQuestion(g, q) })) }));
  return computeBoard(g).map((row) => {
    const got = (s: ReturnType<typeof scoreQuestion>) => s.get(row.teamId)?.points ?? 0;
    const per = scored.map(({ r, qs }) => ({
      title: r.title, points: qs.reduce((n, x) => n + got(x.s), 0), max: qs.reduce((n, x) => n + (x.q.type === "closest" ? 3 : 1), 0),
    }));
    const best = per.filter((x) => x.points > 0).sort((a, b) => b.points / b.max - a.points / a.max || b.points - a.points)[0];
    const all = scored.flatMap((x) => x.qs);
    return {
      teamId: row.teamId, rank: row.rank, total: row.total, best: best?.title ?? null, bestPoints: best?.points ?? 0, bestMax: best?.max ?? 0,
      correct: all.filter((x) => got(x.s) > 0).length, count: all.length,
      solo: g.teams.length < 2 ? 0 : all.filter((x) => x.q.type !== "closest" && got(x.s) > 0 && [...x.s.values()].filter((v) => v.points > 0).length === 1).length,
    };
  });
}

/** Ceny, které neprozradí, kdo vyhraje. */
function awards(g: GameData): Award[] {
  if (g.teams.length < 2) return [];
  const out: Award[] = [];
  const qs = mainRounds(g.rounds).flatMap((r) => r.questions).map((q) => ({ q, s: scoreQuestion(g, q) }));
  const top = (score: (t: TeamRow) => number, min: number) => {
    const list = g.teams.map((t) => ({ t, n: score(t) }));
    const best = Math.max(...list.map((x) => x.n));
    return best >= min ? { who: list.filter((x) => x.n === best).map((x) => x.t.name).join(" a "), n: best } : null;
  };
  const speed = g.teams.flatMap((t) => {
    const ms = qs.flatMap(({ q, s }) => {
      const a = g.answers.find((x) => x.team_id === t.id && x.qid === q.id);
      return a?.ms && (s.get(t.id)?.points ?? 0) > 0 ? [a.ms] : [];
    });
    return ms.length >= Math.min(5, qs.length / 4) ? [{ t, avg: ms.reduce((x, y) => x + y, 0) / ms.length }] : [];
  }).sort((a, b) => a.avg - b.avg)[0];
  if (speed) out.push({ title: "Nejrychlejší prsty", who: speed.t.name, why: `Správně odpovídali průměrně za ${Math.max(1, Math.round(speed.avg / 1000))} s` });
  const solo = top((t) => qs.filter(({ q, s }) => q.type !== "closest" && (s.get(t.id)?.points ?? 0) > 0 && [...s.values()].filter((v) => v.points > 0).length === 1).length, 1);
  if (solo) out.push({ title: "Věděli, co nikdo jiný", who: solo.who, why: solo.n === 1 ? "Jednou měli správně jako jediní" : `${solo.n}× měli správně jako jediní` });
  const guess = top((t) => qs.filter(({ q }) => q.type === "closest").reduce((n, { s }) => n + (s.get(t.id)?.points ?? 0), 0), 2);
  if (guess) out.push({ title: "Nejlepší odhad", who: guess.who, why: `Z odhadů mají ${guess.n} ${guess.n < 5 ? "body" : "bodů"}` });
  const hard = qs.filter(({ q, s }) => q.type !== "closest" && s.size > 0).map(({ q, s }) => ({ q, n: [...s.values()].filter((v) => v.points > 0).length })).sort((a, b) => a.n - b.n)[0];
  if (hard && hard.n < g.teams.length) out.push({ title: "Nejtěžší otázka", who: hard.q.text, why: hard.n === 0 ? "Nevěděl ji nikdo" : hard.n === 1 ? "Věděl ji jediný tým" : `Vědělo ji ${hard.n} z ${g.teams.length} týmů` });
  return out;
}

/** Pořadí na bedně od nejnižšího k prvnímu místu. */
function finalRanks(g: GameData): number[] {
  return [...new Set(computeBoard(g).map((r) => r.rank).filter((r) => r <= 3))].sort((a, b) => b - a);
}

const noteRound = (g: GameData) => g.rounds.some((r) => r.generated && r.enabled);

const pub = (q: Question): PublicQuestion => ({
  id: q.id, type: q.type, text: q.text, options: q.type === "choice" ? q.options : undefined, emoji: q.emoji, image: q.image, audio: q.audio, unit: q.unit,
});

const card = (t: TeamRow) => ({ id: t.id, name: t.name, emoji: t.emoji, color: t.color, members: t.members, wave: t.wave, photo: t.photo, react: t.react });

function base(g: GameData): BaseView & { cur: Round | null } {
  const { phase, r, q, seq, deadline, play } = g.state;
  const list = mainRounds(g.rounds);
  const cur = g.rounds.find((x) => x.id === r) ?? null;
  return {
    v: g.version, now: Date.now(), code: g.code, title: g.title, phase, seq, q, deadline, play,
    roundNo: cur ? list.indexOf(cur) + 1 : 0,
    roundCount: list.length,
    round: cur && { id: cur.id, title: cur.title, intro: cur.intro, count: cur.questions.length, tiebreak: !!cur.tiebreak, generated: !!cur.generated },
    teams: g.teams.map(card),
    board: [],
    auto: g.state.auto ?? null, nextAt: g.state.nextAt ?? null, held: !!g.state.held, isBreak: breakHere(g, g.state), afterBreak: phase === "intro" && !!cur && breakHere(g, { ...g.state, phase: "board", r: list[list.indexOf(cur) - 1]?.id ?? null }),
    ready: readyTeams(g), path: list.map((x) => x.title),
    cur,
  };
}

const shownAnswer = (q: Question) => (q.type === "bool" ? (q.answer === "ano" ? "Pravda" : "Lež") : q.type === "closest" ? `${q.answer}${q.unit ? ` ${q.unit}` : ""}` : q.answer);

export function screenView(g: GameData): ScreenView {
  const { cur, ...b } = base(g);
  const { phase, q } = g.state;
  const question = cur && (phase === "question" || phase === "reveal") ? cur.questions[q] : null;
  let reveal: Reveal | null = null;
  if (phase === "reveal" && question) {
    const s = scoreQuestion(g, question);
    reveal = {
      answer: shownAnswer(question), note: question.note,
      results: g.teams.map((t) => ({ teamId: t.id, value: s.get(t.id)?.value ?? "", points: s.get(t.id)?.points ?? 0 })),
    };
  }
  const ranks = finalRanks(g);
  const shownRanks = phase === "final" ? ranks.slice(0, q) : [];
  const complete = phase === "final" && q >= ranks.length;
  const board = phase === "board" || phase === "final" ? computeBoard(g) : [];
  return {
    ...b,
    // dokud není vyhlášeno, neposílají se na plátno ani body
    board: phase === "final" && !complete ? board.filter((r) => shownRanks.includes(r.rank)) : board,
    question: question ? pub(question) : null,
    answered: question && phase === "question" ? g.answers.filter((a) => a.qid === question.id && a.value.trim()).map((a) => a.team_id) : [],
    noteCount: noteRound(g) ? g.notes.length : null,
    awards: phase === "final" && q === 0 ? awards(g) : [],
    summaries: phase === "final" ? summarize(g).filter((x) => shownRanks.includes(x.rank)) : [],
    list: phase === "lastcall" && cur ? cur.questions.map(pub) : [],
    reveal,
    shownRanks,
  };
}

export function teamView(g: GameData, team: TeamRow): TeamView {
  const { cur, ...b } = base(g);
  const { phase, q } = g.state;
  const open = openQuestions(g);
  const count = !cur || phase === "intro" ? 0 : phase === "question" ? q + 1 : cur.questions.length;
  const finalShown = phase === "final" && q >= finalRanks(g).length;
  return {
    ...b,
    board: phase === "board" || finalShown ? computeBoard(g) : [],
    // body za rozehrané kolo se přičtou až s pořadím, dřív by prozradily výsledek
    me: { ...card(team), total: phase === "final" && !finalShown ? 0 : computeBoard(g).find((b) => b.teamId === team.id)?.total ?? 0 },
    summary: finalShown ? summarize(g).find((x) => x.teamId === team.id) ?? null : null,
    noted: noteRound(g) ? g.notes.filter((n) => n.team_id === team.id).map((n) => n.member) : null,
    open: open.length > 0,
    questions: (cur?.questions.slice(0, count) ?? []).map((x, i) => {
      const a = g.answers.find((y) => y.team_id === team.id && y.qid === x.id);
      const seen = phase === "board" || (phase === "reveal" && i <= q);
      return {
        ...pub(x), value: a?.value ?? "", by: a?.by_name ?? "", sent: !!a?.sent,
        result: seen ? { answer: shownAnswer(x), points: scoreQuestion(g, x).get(team.id)?.points ?? 0 } : null,
      };
    }),
    revealIndex: phase === "reveal" ? q : null,
    finalShown,
  };
}

export function findProblems(rounds: Round[]): string[] {
  const out: string[] = [];
  for (const r of rounds) {
    if (!r.enabled) continue;
    r.questions.forEach((q, i) => {
      const at = `${r.title}, otázka ${i + 1}`;
      if (!q.text.trim()) out.push(`${at}: chybí znění.`);
      if (q.text.includes("„…“")) out.push(`${at}: místo tří teček dopište hlášku.`);
      if (/ fotce| obrázku/.test(q.text) && !q.image) out.push(`${at}: chybí fotka.`);
      if (!q.answer.trim()) out.push(`${at}: chybí správná odpověď.`);
      else if (q.type === "choice" && !(q.options ?? []).includes(q.answer)) out.push(`${at}: správná odpověď není mezi možnostmi.`);
      else if (q.type === "closest" && parseNumber(q.answer) === null) out.push(`${at}: správná odpověď musí být číslo.`);
    });
  }
  return out;
}

function stepLabel(s: Step | undefined, g: GameData): string {
  if (!s) return "";
  const list = mainRounds(g.rounds);
  const round = g.rounds.find((r) => r.id === s.r);
  switch (s.phase) {
    case "intro": return list[0] === round ? "Začít 1. kolo" : `Představit ${list.indexOf(round!) + 1}. kolo`;
    case "question": return s.q === 0 ? "Ukázat první otázku" : `Ukázat otázku ${s.q + 1}`;
    case "lastcall": return "Poslední minuta na odpovědi";
    case "marking": return "Uzavřít odpovědi";
    case "reveal": return s.q === 0 ? "Odhalit první odpověď" : `Odhalit odpověď ${s.q + 1}`;
    case "board": return "Ukázat pořadí";
    case "final": {
      if (s.q === 0) return "Přejít k vyhlášení";
      const rank = finalRanks(g)[s.q - 1];
      return rank === 1 ? "Vyhlásit vítěze" : `Vyhlásit ${rank}. místo`;
    }
    default: return "Dál";
  }
}

export function hostView(g: GameData): HostView {
  const s = screenView(g);
  const cur = g.rounds.find((r) => r.id === g.state.r);
  const marks: HostView["marks"] = {};
  for (const q of cur?.questions ?? []) {
    const sc = scoreQuestion(g, q);
    marks[q.id] = g.teams.map((t) => {
      const r = sc.get(t.id);
      return { teamId: t.id, value: r?.value ?? "", by: r?.by ?? "", auto: r?.auto ?? false, ok: r?.ok ?? false, points: r?.points ?? 0, override: r?.override ?? null };
    });
  }
  const list = steps(g);
  const i = indexOf(list, g.state);
  const board = computeBoard(g);
  const next = list[i + 1];
  return {
    ...s,
    board,
    limit: g.state.limit ?? 0, pace: g.state.pace ?? 1,
    rounds: g.rounds, roundsRev: g.rounds_rev,
    hostTeams: g.teams.map((t) => ({ ...card(t), bonus: t.bonus })),
    marks,
    problems: findProblems(g.rounds),
    hasNext: !!next, hasPrev: i > 0,
    tie: needsTiebreak(g),
    steps: next ? { label: stepLabel(next, g) } : null,
  };
}
