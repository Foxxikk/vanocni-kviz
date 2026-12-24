"use client";
import { clipKey, LINES } from "./hlas";
import { playClip, stopClip } from "./sound";

const store = new Map<string, Promise<ArrayBuffer | null>>();
let turn = 0;

/** null = nahrávka neexistuje, undefined = nepovedlo se ji stáhnout ani napotřetí */
async function load(url: string): Promise<ArrayBuffer | null | undefined> {
  for (const wait of [0, 600, 1800]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const r = await fetch(url).catch(() => null);
    if (r?.status === 404) return null;
    const data = r?.ok ? await r.arrayBuffer().catch(() => null) : null;
    if (data) return data;
  }
}

function clip(speaker: string, key: string) {
  const url = `/hlas/${speaker}/${key}.mp3`;
  let c = store.get(url);
  if (!c) {
    c = load(url).then((data) => {
      // dočasný výpadek se nesmí zapamatovat jako chybějící nahrávka
      if (data === undefined) store.delete(url);
      return data ?? null;
    });
    store.set(url, c);
  }
  return c;
}

let known: Promise<Set<string>> | null = null;
/** Klíče všech vět, které hlas umí. */
export const knownClips = () => (known ??= fetch("/hlas/klice.json").then((r) => r.json()).then((k: string[]) => new Set(k)).catch(() => {
  known = null;
  return new Set<string>();
}));

/** Stáhne celý hlas dopředu, aby večer nezávisel na wifi. */
export async function preload(speaker: string) {
  const keys = [...(await knownClips())];
  for (let i = 0; i < keys.length; i += 6) await Promise.all(keys.slice(i, i + 6).map((k) => clip(speaker, k)));
}

export function hush() {
  turn++;
  stopClip();
}

/** Přečte věty za sebou. Co hlas nezná, přeskočí. Vyřeší se, až domluví. */
export async function say(speaker: string, lines: string[]): Promise<void> {
  hush();
  const mine = turn;
  // další věty se stahují předem, ať mezi nimi nevznikne díra
  const clips = lines.map((line) => clip(speaker, clipKey(line)));
  for (const [i, c] of clips.entries()) {
    const data = await c;
    if (i && data) await new Promise((r) => setTimeout(r, 300));
    if (mine !== turn) return;
    if (data) await playClip(data).catch(() => {});
    if (mine !== turn) return;
  }
}
export const sample = (speaker: string) => say(speaker, [LINES.sample]);
