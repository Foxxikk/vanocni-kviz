import type { GameData, NoteRow, Question, Round } from "./types";

/** Začátky vět, které hráč před hrou doplní na telefonu. Bez rodu, ať neprozradí autora. */
export const PROMPTS = [
  "Nejdivnější dárek, který mi kdy přinesl Ježíšek:",
  "Můj největší vánoční průšvih:",
  "Cukroví, které jím jen ze slušnosti:",
  "Moje tajné přání Ježíškovi:",
  "Na Vánocích mi nejvíc leze na nervy:",
  "Pohádka, u které pokaždé usnu:",
  "Předsevzetí, které mi ještě nikdy nevyšlo:",
  "Kdyby o mně točili vánoční film, jmenoval by se:",
];
const MAX = 8;

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Autory střídá po týmech, protože vlastní větu každý tým pozná a bod za ni má jistý. */
function pick(g: GameData): NoteRow[] {
  const piles = shuffle(g.teams.map((t) => shuffle(g.notes.filter((n) => n.team_id === t.id)))).filter((p) => p.length);
  const out: NoteRow[] = [];
  for (let k = 0; out.length < MAX && piles.some((p) => p[k]); k++) for (const p of piles) if (p[k] && out.length < MAX) out.push(p[k]);
  return shuffle(out);
}

/** Na startu složí kolo „Kdo to napsal?“. Vrací nová kola, nebo null, když není z čeho nebo už složené je. */
export function composeRounds(g: GameData): Round[] | null {
  const round = g.rounds.find((r) => r.generated && r.enabled && !r.questions.length);
  if (!round) return null;
  const people = g.teams.flatMap((t) => t.members.map((name) => ({ team: t, name })));
  const label = (teamId: string, name: string) => {
    const team = g.teams.find((t) => t.id === teamId);
    return people.filter((p) => p.name.toLowerCase() === name.toLowerCase()).length > 1 ? `${name} (${team?.name})` : name;
  };
  const names = [...new Set(people.map((p) => label(p.team.id, p.name)))];
  const notes = pick(g).filter((n) => names.includes(label(n.team_id, n.member)));
  if (notes.length < 3 || names.length < 4) return null;
  const questions = notes.map((n, i): Question => {
    const answer = label(n.team_id, n.member);
    return {
      id: `${round.id}-${i + 1}`, type: "choice", text: `${PROMPTS[n.prompt] ?? PROMPTS[0]} „${n.text}“`, answer,
      options: shuffle([answer, ...shuffle(names.filter((x) => x !== answer)).slice(0, 3)]),
    };
  });
  return g.rounds.map((r) => (r === round ? { ...r, questions } : r));
}
