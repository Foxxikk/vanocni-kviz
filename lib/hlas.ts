import type { Phase, QType } from "./types";

/**
 * Moderátorka čte hotové nahrávky z public/hlas/<hlas>/<klíč>.mp3. Klíč je otisk textu, takže upravená
 * otázka nahrávku nemá a přečte si ji každý sám. Nahrávky vyrábí scripts/hlas (viz README).
 */
export const VOICES = [
  { id: "ema", name: "Ema" },
  { id: "klara", name: "Klára" },
  { id: "tereza", name: "Tereza" },
] as const;
export const DEFAULT_VOICE = VOICES[0].id;
export const voiceId = (v: unknown): string => VOICES.find((x) => x.id === v)?.id ?? DEFAULT_VOICE;

export function clipKey(text: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const ch of text.normalize("NFC")) {
    const c = ch.codePointAt(0)!;
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Věta končí jen jednou tečkou, i když text sám končí otazníkem nebo zkratkou. */
const stop = (t: string) => (/[.?!…]$/.test(t) ? t : `${t}.`);

const ORD = ["", "První", "Druhé", "Třetí", "Čtvrté", "Páté", "Šesté", "Sedmé", "Osmé", "Deváté", "Desáté"];
const ORD_LOC = ["", "prvním", "druhém", "třetím", "čtvrtém", "pátém", "šestém", "sedmém", "osmém", "devátém", "desátém"];
export const MAX_SPOKEN_ROUND = ORD.length - 1;
export const MAX_SPOKEN_POINTS = 80;

export const LINES = {
  sample: "Dobrý večer, Kolibovi! Já budu dneska číst otázky. Tak ať vám to pálí.",
  welcome: "Dobrý večer a vítejte u Vánočního kvízu u Kolibů! Vezměte si telefon, naskenujte kód na obrazovce a založte tým.",
  lastcall: "Poslední minuta! Zkontrolujte si odpovědi, potom už je nepůjde změnit.",
  marking: "Čas vypršel. Podíváme se, jak jste dopadli.",
  who: "Kdo z vás tohle napsal?",
  breakTime: "A teď je čas na přestávku. Dolijte si, vezměte si cukroví a až budete zpátky, klepněte na telefonu.",
  tiebreak: "Máme shodu, takže rozhodne rozstřel!",
  points: (n: number) => `Mají ${n} ${n === 1 ? "bod" : n >= 2 && n <= 4 ? "body" : "bodů"}.`,
  best: (title: string) => `Nejlíp jim šlo kolo ${stop(title)}`,
  solo: "A na některé otázky znali odpověď jako jediní.",
  everyone: "A věděli to všichni!",
  single: "A věděl to jen jediný tým!",
  nobody: "Tentokrát to nevěděl nikdo.",
  over: "Je dohráno! Zhasněte lustr, přichází vyhlášení výsledků.",
  third: "Třetí místo obsadili…",
  second: "Na druhém místě skončili…",
  first: "A vítězem Vánočního kvízu u Kolibů se stávají…",
  round: (n: number) => `${ORD[n] ?? "Další"} kolo.`,
  board: (n: number) => (ORD[n] ? `Takhle to vypadá po ${ORD_LOC[n]} kole.` : "Takhle to teď vypadá."),
  intro: (title: string, intro: string) => `${stop(title)} ${intro}`,
  question: (type: QType, text: string, options?: string[]) =>
    type === "bool" ? `Pravda, nebo lež? ${text}` : type === "choice" && options?.length ? `${text} ${options.map((o, i) => `${"ABCDEF"[i]}: ${stop(o)}`).join(" ")}` : text,
  answer: (type: QType, answer: string, note?: string) =>
    `${type === "bool" ? (answer === "Pravda" ? "Je to pravda." : "Je to lež.") : `Správně je: ${stop(answer)}`}${note ? ` ${note}` : ""}`,
};

/** Co z pohledu na hru rozhoduje o tom, co se má číst. */
export interface Spoken {
  phase: Phase;
  roundNo: number;
  round: { title: string; intro: string; tiebreak: boolean; generated?: boolean } | null;
  question: { type: QType; text: string; options?: string[]; audio?: string } | null;
  reveal: { answer: string; note?: string; results: { points: number }[] } | null;
  isBreak: boolean;
  shownRanks: number[];
  summaries: { rank: number; total: number; best: string | null; solo: number }[];
}

/** Nahrávky, které mají v tomhle kroku zaznít za sebou. */
export function script(v: Spoken): string[] {
  const { round, question: q } = v;
  switch (v.phase) {
    case "intro": return round ? [LINES.round(v.roundNo), LINES.intro(round.title, round.intro)] : [];
    case "question":
      if (!q || !round) return [];
      // melodii nesmí zdržovat ani překřikovat čtení, otázka je na obrazovce
      if (q.audio) return [];
      if (round.generated) return [LINES.who];
      return [...(round.tiebreak ? [LINES.tiebreak] : []), LINES.question(q.type, q.text, q.options)];
    case "lastcall": return [LINES.lastcall];
    case "marking": return round?.tiebreak ? [] : [LINES.marking];
    case "reveal": {
      if (!q || !v.reveal) return [];
      const right = v.reveal.results.filter((r) => r.points > 0).length, all = v.reveal.results.length;
      const extra = all > 1 && q.type !== "closest" ? (right === all ? [LINES.everyone] : right === 0 ? [LINES.nobody] : right === 1 && all > 2 ? [LINES.single] : []) : [];
      return [...(round?.generated ? [] : [LINES.answer(q.type, v.reveal.answer, v.reveal.note)]), ...extra];
    }
    case "board": return [LINES.board(v.roundNo), ...(v.isBreak ? [LINES.breakTime] : [])];
    case "final": {
      const r = v.shownRanks[v.shownRanks.length - 1];
      const list = v.summaries.filter((x) => x.rank === r);
      if (!r || !list.length) return [LINES.over];
      const one = list.length === 1 ? list[0] : null;
      return [
        r === 1 ? LINES.first : r === 2 ? LINES.second : LINES.third, LINES.points(list[0].total),
        ...(one?.best ? [LINES.best(one.best)] : []), ...(one?.solo ? [LINES.solo] : []),
      ];
    }
    default: return [];
  }
}
