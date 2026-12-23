"use client";

/** Lidové a dávno volné melodie: "tón:doby", pomlka je "-". */
export const MELODIES: Record<string, { name: string; bpm: number; notes: string }> = {
  jingle: { name: "Rolničky", bpm: 190, notes: "E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2" },
  silent: { name: "Tichá noc", bpm: 100, notes: "G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3" },
  narodil: { name: "Narodil se Kristus Pán", bpm: 116, notes: "F4:1 F4:1 A4:1 Bb4:1 C5:1 D5:1 C5:2 Bb4:1 C5:1 D5:1 C5:2 -:1 F4:1 F4:1 A4:1 Bb4:1 C5:1 D5:1 C5:2 Bb4:1 C5:1 D5:1 C5:3" },
  wish: { name: "We Wish You a Merry Christmas", bpm: 160, notes: "D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:2" },
  tannenbaum: { name: "O Tannenbaum", bpm: 96, notes: "C4:1 F4:.75 F4:.25 F4:1 G4:1 A4:.75 A4:.25 A4:1.5 A4:.5 G4:.5 A4:.5 Bb4:1 E4:1 G4:1 F4:2 C4:1 F4:.75 F4:.25 F4:1 G4:1 A4:.75 A4:.25 A4:1.5 A4:.5 G4:.5 A4:.5 Bb4:1 E4:1 G4:1 F4:2" },
  wenceslas: { name: "Good King Wenceslas", bpm: 132, notes: "G4:1 G4:1 G4:1 A4:1 G4:1 G4:1 D4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 G4:1 G4:1 G4:1 A4:1 G4:1 G4:1 D4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2" },
  bells: { name: "Carol of the Bells", bpm: 168, notes: Array(8).fill("Bb5:1 A5:.5 Bb5:.5 G5:1").join(" ") },
  joy: { name: "Joy to the World", bpm: 104, notes: "D5:1 C#5:.75 B4:.25 A4:1.5 G4:.5 F#4:1 E4:1 D4:1.5 A4:.5 B4:1.5 B4:.5 C#5:1.5 C#5:.5 D5:3" },
};

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let stopCurrent: (() => void) | null = null;

export async function unlockAudio(): Promise<boolean> {
  try {
    if (!ctx) {
      ctx = new AudioContext({ latencyHint: "playback" });
      master = ctx.createGain();
      master.gain.value = 0.8;
      // souběh hudby, řeči a zvonků by jinak přebudil výstup a praskal
      const limit = new DynamicsCompressorNode(ctx, { threshold: -6, knee: 4, ratio: 12, attack: 0.003, release: 0.2 });
      master.connect(limit).connect(ctx.destination);
    }
    if (ctx.state !== "running") await ctx.resume();
    return ctx.state === "running";
  } catch {
    return false;
  }
}

const SEMI: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
function freq(n: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n)!;
  return 440 * 2 ** ((SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) - 4) * 12) / 12);
}

/** Tón hrací skříňky: základ, oktáva a kovový nádech. */
function pluck(at: number, f: number, out: AudioNode, vol = 0.35, len = 1.6) {
  if (!ctx) return;
  for (const [mult, amp, decay] of [[1, 1, 1], [2, 0.45, 0.6], [5.4, 0.12, 0.18]] as const) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f * mult;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol * amp, at + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len * decay);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + len * decay + 0.05);
  }
}

export function stopAudio() {
  stopCurrent?.();
  stopCurrent = null;
}

/** Přehraje melodii nebo nahraný soubor, vrací délku v sekundách. */
export async function playTrack(id: string): Promise<number> {
  if (!(await unlockAudio()) || !ctx || !master) return 0;
  stopAudio();
  const bus = ctx.createGain();
  bus.connect(master);
  let cancelled = false;
  stopCurrent = () => {
    cancelled = true;
    bus.gain.setTargetAtTime(0, ctx!.currentTime, 0.08);
    setTimeout(() => bus.disconnect(), 600);
  };
  if (id.startsWith("media:")) {
    const buf = await fetch(`/api/media/${id.slice(6)}`).then((r) => r.arrayBuffer()).then((b) => ctx!.decodeAudioData(b));
    if (cancelled) return 0;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(bus);
    src.start();
    return buf.duration;
  }
  const m = MELODIES[id];
  if (!m) return 0;
  const beat = 60 / m.bpm;
  let t = ctx.currentTime + 0.15;
  const start = t;
  for (const part of m.notes.split(" ")) {
    const [n, d] = part.split(":");
    if (n !== "-") {
      const f = freq(n);
      pluck(t, f < 500 ? f * 2 : f, bus);
    }
    t += Number(d) * beat;
  }
  return t - start + 1;
}

/** Koledy k přestávce. Žádná z nich není v kole Poznej melodii, aby nenapověděly. */
const CAROLS: { bpm: number; notes: string }[] = [
  { bpm: 104, notes: "G4:1 G4:2 D4:1 G4:1 A4:2 D4:2 B4:1 A4:1 B4:1 C5:1 B4:2 A4:1 G4:1 G4:2 F#4:1 E4:1 F#4:1 G4:1 A4:1 B4:1 F#4:2 E4:1 D4:1 D4:3 G4:1 G4:1 F#4:1 G4:1 A4:1 G4:2 D4:1 B4:1 B4:1 A4:1 B4:1 C5:1 B4:2 A4:1 B4:1 C5:1 B4:1 A4:1 G4:1 F#4:2 G4:1 C5:1 B4:2 A4:1.5 G4:.5 G4:3" },
  { bpm: 96, notes: "C5:1 C5:1.5 Bb4:.5 A4:1 A4:1.5 G4:.5 F4:1 F4:1 E4:1 D4:1 C4:2 C4:1 C4:1.5 D4:.5 C4:1 C4:1 G4:1 E4:1 D4:1 C4:1 F4:1 A4:3" },
  { bpm: 126, notes: "E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 B4:1 C5:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 E4:1 F#4:1 G4:1 A4:2 G4:1 A4:1 B4:2 C5:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:3" },
  { bpm: 100, notes: "F#4:.5 E4:.5 D4:1.5 E4:.5 F#4:.5 G4:.5 A4:2 B4:.5 C#5:.5 D5:1 C#5:1 B4:1 A4:2 B4:.5 C#5:.5 D5:1 C#5:1 B4:1 A4:1 B4:1 C#5:1 D5:1 A4:1 G4:1 F#4:3" },
];
const QUIET = 0.22;
let carols: { gain: GainNode; timer: ReturnType<typeof setTimeout> | undefined } | null = null;
let track = 0;

export function stopCarols() {
  if (!carols || !ctx) return;
  const { gain, timer } = carols;
  carols = null;
  clearTimeout(timer);
  gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  setTimeout(() => gain.disconnect(), 2500);
}

/** Tiše hraje dokola, dokud ji něco nevypne. */
export async function startCarols() {
  if (carols || !(await unlockAudio()) || !ctx || !master || carols) return;
  const gain = ctx.createGain();
  gain.gain.value = QUIET;
  gain.connect(master);
  const me = (carols = { gain, timer: undefined as ReturnType<typeof setTimeout> | undefined });
  const next = () => {
    if (carols !== me || !ctx) return;
    const { bpm, notes } = CAROLS[track++ % CAROLS.length], beat = 60 / bpm;
    let t = ctx.currentTime + 0.2;
    const start = t;
    for (const part of notes.split(" ")) {
      const [n, d] = part.split(":");
      pluck(t, freq(n) * (freq(n) < 500 ? 2 : 1), gain, 0.35, 2.2);
      t += Number(d) * beat;
    }
    me.timer = setTimeout(next, (t - start + 3) * 1000);
  };
  next();
}

let voice: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
/** Utne řeč krátkým ztišením, aby neluplo. */
export function stopClip() {
  if (!voice || !ctx) return;
  voice.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  voice.src.stop(ctx.currentTime + 0.15);
  voice = null;
}
/** Přehraje jednu nahrávku hlasu, vyřeší se po jejím konci. */
export async function playClip(data: ArrayBuffer): Promise<void> {
  if (!(await unlockAudio()) || !ctx || !master) return;
  // decodeAudioData si vstup přivlastní, do příštího přehrání musí zůstat kopie
  const buffer = await ctx.decodeAudioData(data.slice(0));
  stopClip();
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const gain = ctx.createGain();
  src.connect(gain).connect(master);
  voice = { src, gain };
  src.start();
  carols?.gain.gain.setTargetAtTime(QUIET * 0.25, ctx.currentTime, 0.15);
  await new Promise<void>((done) => {
    src.onended = () => done();
    setTimeout(done, buffer.duration * 1000 + 500);
  });
  if (ctx) carols?.gain.gain.setTargetAtTime(QUIET, ctx.currentTime, 0.6);
}

export const sfx = {
  tick: () => run((t, o) => pluck(t, 1400, o, 0.12, 0.12)),
  chime: () => run((t, o) => ["G5", "C6"].forEach((n, i) => pluck(t + i * 0.12, freq(n), o, 0.2))),
  gong: () => run((t, o) => ["C4", "G4", "C5"].forEach((n) => pluck(t, freq(n), o, 0.3, 3))),
  reveal: () => run((t, o) => ["C5", "E5", "G5", "C6"].forEach((n, i) => pluck(t + i * 0.07, freq(n), o, 0.22))),
  splash: () => run((t, o) => ["C6", "E6", "G5"].forEach((n, i) => pluck(t + i * 0.05, freq(n), o, 0.1, 0.4))),
  pop: () => run((t, o) => pluck(t, 180 + Math.random() * 60, o, 0.12, 0.5)),
  fanfare: () => run((t, o) => ["G4", "C5", "E5", "G5", "E5", "G5", "C6"].forEach((n, i) => pluck(t + [0, 0.16, 0.32, 0.48, 0.72, 0.88, 1.1][i], freq(n), o, 0.35, i === 6 ? 3 : 1.2))),
};

function run(fn: (t: number, out: AudioNode) => void) {
  if (ctx?.state === "running" && master) fn(ctx.currentTime + 0.02, master);
}
