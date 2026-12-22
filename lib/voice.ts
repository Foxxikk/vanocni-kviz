"use client";

/** Hlasatel pro auto mod. Používá český hlas, který je v počítači; když žádný není, mlčí. */
let voice: SpeechSynthesisVoice | null = null;

function find() {
  if (typeof speechSynthesis === "undefined") return null;
  voice ??= speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("cs")) ?? null;
  return voice;
}
if (typeof speechSynthesis !== "undefined") speechSynthesis.addEventListener?.("voiceschanged", find);

export const hasVoice = () => !!find();

export function hush() {
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

/** Vyřeší se, až domluví (nebo hned, když mluvit nejde). */
export function say(text: string): Promise<void> {
  hush();
  const v = find();
  if (!v || !text.trim()) return Promise.resolve();
  return new Promise((done) => {
    const u = new SpeechSynthesisUtterance(text.replace(/[„“]/g, ""));
    u.voice = v;
    u.lang = v.lang;
    u.rate = 1.02;
    // některé prohlížeče událost konce ztratí, časovač zaručí, že se hra nezasekne
    const limit = setTimeout(done, 4000 + text.length * 95);
    u.onend = u.onerror = () => {
      clearTimeout(limit);
      done();
    };
    speechSynthesis.speak(u);
  });
}
