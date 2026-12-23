export type QType = "choice" | "bool" | "text" | "closest";

export interface Question {
  id: string;
  type: QType;
  text: string;
  options?: string[];
  /** choice: přesný text správné možnosti, bool: "ano" | "ne", closest: číslo */
  answer: string;
  /** další uznávané odpovědi (jen text) */
  accept?: string[];
  /** zajímavost, kterou moderátor přečte po odhalení */
  note?: string;
  emoji?: string;
  image?: string;
  /** id zabudované melodie, nebo "media:<id>" pro nahraný zvuk */
  audio?: string;
  unit?: string;
}

export interface Round {
  id: string;
  title: string;
  intro: string;
  /** orientační čas na otázku v sekundách, 0 = bez časomíry */
  seconds: number;
  enabled: boolean;
  tiebreak?: boolean;
  /** otázky vzniknou na startu z toho, co hráči napsali do telefonu */
  generated?: boolean;
  /** otázky odložené zkrácením večera, návrat na začátek je vrátí */
  spare?: Question[];
  questions: Question[];
}

export type Phase = "lobby" | "intro" | "question" | "lastcall" | "marking" | "reveal" | "board" | "final";

export interface AutoSettings {
  /** kolik týmů čekáme, než se začne odpočítávat start */
  expect: number;
  /** délka přestávky v polovině v minutách, 0 = bez přestávky */
  pause: number;
  /** plátno čte otázky nahlas */
  voice: boolean;
  /** který z hlasů v lib/hlas.ts */
  speaker?: string;
}

export interface GameState {
  phase: Phase;
  /** id kola */
  r: string | null;
  /** pořadí otázky, ve finále pořadí odhalení */
  q: number;
  seq: number;
  deadline: number | null;
  /** kdy tenhle krok začal */
  at?: number;
  play: number;
  /** kola započítaná do průběžného pořadí */
  done: string[];
  /** nejvýš tolik otázek z každého kola, 0 = všechny */
  limit?: number;
  /** násobek času na otázky */
  pace?: number;
  /** hra se posouvá sama, null = řídí ji moderátor */
  auto?: AutoSettings | null;
  /** kdy se hra sama posune na další krok */
  nextAt?: number | null;
  /** pozastavený auto mod: kolik milisekund zbývalo */
  held?: { next: number; deadline: number | null } | null;
  /** kola, ve kterých už padla správná odpověď, dál se v nich nedá odpovídat */
  revealed: string[];
}

export interface TeamRow {
  id: string;
  name: string;
  emoji: string;
  color: number;
  secret: string;
  bonus: number;
  /** seq stavu, ve kterém tým potvrdil, že je připravený */
  ready: number;
  wave: number;
  /** id fotky v tabulce media */
  photo: string | null;
  react: { n: number; e: string };
  members: string[];
}

export interface AnswerRow {
  team_id: string;
  qid: string;
  value: string;
  by_name: string;
  override: boolean | null;
  sent: boolean;
  /** za jak dlouho od zobrazení otázky odpověď přišla */
  ms: number | null;
}

export interface NoteRow {
  team_id: string;
  member: string;
  /** pořadí v PROMPTS */
  prompt: number;
  text: string;
}

export interface GameData {
  code: string;
  title: string;
  key_hash: string;
  version: number;
  rounds_rev: number;
  rounds: Round[];
  state: GameState;
  teams: TeamRow[];
  answers: AnswerRow[];
  notes: NoteRow[];
}

export interface PublicQuestion {
  id: string;
  type: QType;
  text: string;
  options?: string[];
  emoji?: string;
  image?: string;
  audio?: string;
  unit?: string;
}

export interface TeamCard {
  id: string;
  name: string;
  emoji: string;
  color: number;
  members: string[];
  wave: number;
  /** id fotky v tabulce media */
  photo: string | null;
  react: { n: number; e: string };
}

export interface BoardRow {
  teamId: string;
  total: number;
  before: number;
  gained: number;
  /** o kolik míst si tým za poslední kolo polepšil */
  move: number;
  rank: number;
}

export interface Award {
  title: string;
  who: string;
  why: string;
}

/** Shrnutí večera jednoho týmu. */
export interface Summary {
  teamId: string;
  rank: number;
  total: number;
  /** název kola, kde tým získal největší díl bodů */
  best: string | null;
  bestPoints: number;
  bestMax: number;
  correct: number;
  count: number;
  /** kolik otázek věděl jako jediný */
  solo: number;
}

export interface Reveal {
  answer: string;
  note?: string;
  results: { teamId: string; value: string; points: number }[];
}

export interface BaseView {
  v: number;
  now: number;
  code: string;
  title: string;
  phase: Phase;
  seq: number;
  q: number;
  deadline: number | null;
  play: number;
  roundNo: number;
  roundCount: number;
  round: { id: string; title: string; intro: string; count: number; tiebreak: boolean; generated: boolean } | null;
  teams: TeamCard[];
  board: BoardRow[];
  auto: AutoSettings | null;
  nextAt: number | null;
  held: boolean;
  isBreak: boolean;
  /** první kolo po přestávce */
  afterBreak: boolean;
  /** týmy, které potvrdily připravenost nebo odeslaly odpověď */
  ready: string[];
  /** názvy kol pro mapu večera */
  path: string[];
}

export interface ScreenView extends BaseView {
  question: PublicQuestion | null;
  answered: string[];
  /** kolik lidí už napsalo větu do kola Kdo to napsal?, null = kolo se nehraje */
  noteCount: number | null;
  list: PublicQuestion[];
  reveal: Reveal | null;
  /** ceny večera, ukazují se před vyhlášením vítězů */
  awards: Award[];
  /** v čem byl který tým dobrý, jen u už vyhlášených */
  summaries: Summary[];
  /** pořadí, která už jsou ve finále odhalená */
  shownRanks: number[];
}

export interface TeamView extends BaseView {
  me: TeamCard & { total: number };
  summary: Summary | null;
  /** členové týmu, kteří už napsali svou větu, null = kolo se nehraje */
  noted: string[] | null;
  open: boolean;
  questions: (PublicQuestion & {
    value: string;
    by: string;
    sent: boolean;
    result: { answer: string; points: number } | null;
  })[];
  revealIndex: number | null;
  finalShown: boolean;
}

export interface HostView extends ScreenView {
  rounds: Round[];
  roundsRev: number;
  limit: number;
  pace: number;
  hostTeams: (TeamCard & { bonus: number })[];
  marks: Record<string, { teamId: string; value: string; by: string; auto: boolean; ok: boolean; points: number; override: boolean | null }[]>;
  problems: string[];
  hasNext: boolean;
  hasPrev: boolean;
  tie: boolean;
  steps: { label: string } | null;
}
