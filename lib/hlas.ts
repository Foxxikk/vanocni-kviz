import type { Phase, QType } from "./types";

/**
 * Televize čte hotové nahrávky z public/hlas/<hlas>/<klíč>.mp3. Klíč je otisk textu, takže upravená
 * otázka nahrávku nemá a přečte si ji každý sám. Nahrávky vyrábí scripts/hlas (viz README).
 */
export const VOICES = [
  { id: "jan", name: "Jan" },
  { id: "deda2", name: "Děda" },
  { id: "klara2", name: "Klára" },
  { id: "tereza", name: "Tereza" },
] as const;
export const DEFAULT_VOICE: string = "jan";
/** Neznámý nebo zrušený hlas znamená výchozí. Bývalé výchozí hlasy ("klara", "deda") mají nové id, ať je staré kvízy nedrží. */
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
export const MAX_SPOKEN_POINTS = 75;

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

/** Krátké hlášky podle toho, co se ve hře zrovna stalo. Varianty se střídají. */
export const QUIPS = {
  everyone: ["A věděli to všichni!", "Všichni správně! To snad někdo napovídal.", "Plný počet! Kolibovi jsou dneska ve formě.", "To byla asi moc lehká, že?", "Všichni! Tak příště přitvrdíme."],
  nobody: ["Tentokrát to nevěděl nikdo.", "Nikdo? Tak na uklidněnou cukroví.", "Ticho jako u rybníka. Bod si nechávám já.", "Tak tohle byl pořádný oříšek!", "Nevadí, od toho jsou Vánoce, aby se člověk něco dozvěděl."],
  single: ["A věděl to jen jediný tým!", "Jediný tým! Ostatní jen tiše závidí.", "Jeden tým to věděl. Kdo z vás tam sedí s encyklopedií?", "Osamělý bod, ale o to cennější."],
  butOne: ["Skoro všichni! Jen jednomu týmu to uteklo.", "Jeden tým zaváhal. Neprozradím který, ale vidíte to sami.", "Až na jednu loďku všichni správně."],
  fooled: ["Většina se nechala nachytat!", "Tady jste se hromadně spletli. Aspoň v tom nejste sami.", "Tolik špatných odpovědí a tak jistě odeslaných!"],
  bullseye: ["Trefa přímo do černého!", "Přesně na číslo! To už je podezřelé."],
  leader: ["Máme nového lídra!", "A na čele se to otočilo!", "První místo má nového majitele. Tak ať si ho hlídá!"],
  tied: ["Na čele je to úplně vyrovnané!", "O první místo se vás pere víc. Tohle bude napínavé.", "Nahoře je plno. Někdo bude muset uhnout."],
  away: ["Vedoucí tým nám začíná utíkat. Chytejte ho!", "Tak tomuhle se říká náskok. Ostatní, zaberte!"],
  jump: ["A máme tu skokana kola!", "Někdo pořádně zabral a letí nahoru!", "Koukejte na ten skok v pořadí!"],
  perfect: ["Kolo úplně bez chyby. Klobouk dolů!", "Někdo měl všechno správně. Tomu tedy říkám výkon!"],
  calm: ["Nic není ztraceno, hraje se dál.", "Kdo je dole, má aspoň koho dohánět.", "Pořád se může stát úplně cokoliv."],
  joined: ["Vítejte na palubě!", "A další loďka připlouvá!", "Nový tým je tady. Konkurence roste!", "Výborně, další odvážlivci!"],
  lastQuestion: ["A poslední otázka tohoto kola.", "Ještě jedna a kolo máme za sebou."],
  back: ["Vítejte zpátky! Doufám, že ještě zbylo cukroví.", "Tak co, dolito? Jedeme dál!"],
  lastRound: ["Pozor, tohle je poslední kolo. Teď se rozhodne!"],
  close: ["Rozhodly úplné maličkosti!"],
  bye: ["Děkuju za hru. Krásné Vánoce všem Kolibovým!"],
} satisfies Record<string, string[]>;
type Quip = keyof typeof QUIPS;
const quip = (k: Quip, seq: number) => QUIPS[k][seq % QUIPS[k].length];

type Row = { teamId: string; rank: number; total: number; gained: number; move: number };
/** Čím je pořadí po kole zajímavé a koho se to týká. */
export function boardStory(board: Row[], max: number, seq: number): { kind: Quip; line: string; teams: string[]; by: number } {
  const tell = (kind: Quip, rows: Row[] = [], by = 0) => ({ kind, line: quip(kind, seq), teams: rows.map((r) => r.teamId), by });
  const top = board.filter((r) => r.rank === 1), second = board.find((r) => r.rank > 1);
  if (board.length < 2 || !top[0]?.total) return tell("calm");
  const perfect = board.filter((r) => max > 1 && r.gained === max);
  const best = Math.max(...board.map((r) => r.move)), jump = board.filter((r) => r.move === best);
  if (top.length === 1 && top[0].move > 0) return tell("leader", top);
  if (best >= 2 && jump.length === 1) return tell("jump", jump, best);
  if (perfect.length === 1) return tell("perfect", perfect);
  if (top.length > 1 && top.length < board.length) return tell("tied", top);
  if (top.length === 1 && second && top[0].total - second.total >= 5) return tell("away", top, top[0].total - second.total);
  return tell("calm");
}

/** Co z pohledu na hru rozhoduje o tom, co se má číst. */
export interface Spoken {
  phase: Phase;
  roundNo: number;
  seq: number;
  q: number;
  roundCount: number;
  /** má večer přestávku a tohle je první kolo po ní */
  afterBreak: boolean;
  board: Row[];
  round: { title: string; intro: string; tiebreak: boolean; generated?: boolean; count: number } | null;
  question: { type: QType; text: string; options?: string[]; audio?: string } | null;
  reveal: { answer: string; note?: string; results: { points: number; value: string }[] } | null;
  isBreak: boolean;
  shownRanks: number[];
  summaries: { rank: number; total: number; best: string | null; solo: number }[];
}

/** O kolik bodů vyhrál první tým před dalším. */
function margin(board: Row[]) {
  const top = board.find((r) => r.rank === 1), next = board.find((r) => r.rank > 1);
  return top && next ? top.total - next.total : 99;
}

/** Nahrávky, které mají v tomhle kroku zaznít za sebou. */
export function script(v: Spoken): string[] {
  const { round, question: q } = v;
  switch (v.phase) {
    case "intro": return round ? [...(v.afterBreak ? [quip("back", v.seq)] : []), LINES.round(v.roundNo), ...(v.roundNo === v.roundCount && v.roundCount > 1 ? [quip("lastRound", v.seq)] : []), LINES.intro(round.title, round.intro)] : [];
    case "question":
      if (!q || !round) return [];
      // melodii nesmí zdržovat ani překřikovat čtení, otázka je na obrazovce
      if (q.audio) return [];
      const last = round.count > 2 && v.q === round.count - 1 && !round.tiebreak ? [quip("lastQuestion", v.roundNo)] : [];
      if (round.generated) return [...last, LINES.who];
      return [...last, ...(round.tiebreak ? [LINES.tiebreak] : []), LINES.question(q.type, q.text, q.options)];
    case "lastcall": return [LINES.lastcall];
    case "marking": return round?.tiebreak ? [] : [LINES.marking];
    case "reveal": {
      if (!q || !v.reveal) return [];
      const right = v.reveal.results.filter((r) => r.points > 0).length, all = v.reveal.results.length;
      const wrong = new Map<string, number>();
      for (const r of v.reveal.results) if (!r.points && r.value) wrong.set(r.value, (wrong.get(r.value) ?? 0) + 1);
      const kind: Quip | null = all < 2 ? null
        : q.type === "closest" ? (v.reveal.results.some((r) => r.value && parseFloat(r.value.replace(/\s/g, "").replace(",", ".")) === parseFloat(v.reveal!.answer.replace(/\s/g, "").replace(",", "."))) ? "bullseye" : null)
        : right === all ? "everyone" : right === 0 ? "nobody"
        : all > 2 && right === 1 ? "single" : all > 3 && right === all - 1 ? "butOne"
        : all > 3 && Math.max(0, ...wrong.values()) > all / 2 ? "fooled" : null;
      const extra = kind ? [quip(kind, v.seq)] : [];
      return [...(round?.generated ? [] : [LINES.answer(q.type, v.reveal.answer, v.reveal.note)]), ...extra];
    }
    case "board": return [LINES.board(v.roundNo), boardStory(v.board, v.round?.count ?? 0, v.seq).line, ...(v.isBreak ? [LINES.breakTime] : [])];
    case "final": {
      const r = v.shownRanks[v.shownRanks.length - 1];
      const list = v.summaries.filter((x) => x.rank === r);
      if (!r || !list.length) return [LINES.over];
      const one = list.length === 1 ? list[0] : null;
      return [
        r === 1 ? LINES.first : r === 2 ? LINES.second : LINES.third, LINES.points(list[0].total),
        ...(one?.best ? [LINES.best(one.best)] : []), ...(one?.solo ? [LINES.solo] : []),
        ...(r === 1 ? [...(margin(v.board) <= 2 ? [quip("close", 0)] : []), quip("bye", 0)] : []),
      ];
    }
    default: return [];
  }
}
