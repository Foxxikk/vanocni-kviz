"use client";
import { api } from "./client";
import type { ScreenView } from "./types";

/** Tři týmy robotů pro zkoušku nanečisto. Hraje za ně prohlížeč s plátnem, server o nich nic neví. */
const NAMES = [["Robot Karel", "Karel"], ["Robotka Božka", "Božka"], ["Robot Ferda", "Ferda"]];
const place = (code: string) => `kviz:roboti:${code}`;

export const markTrial = (code: string) => sessionStorage.setItem(place(code), "[]");
export const isTrial = (code: string) => {
  try {
    return sessionStorage.getItem(place(code)) !== null;
  } catch {
    return false;
  }
};

const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

export function runBots(code: string, look: () => ScreenView | null): () => void {
  const G = `/api/games/${code}`;
  let secrets: string[] = JSON.parse(sessionStorage.getItem(place(code)) ?? "[]");
  let stop = false, step = "";
  const timers: ReturnType<typeof setTimeout>[] = [];
  const as = (s: string) => ({ "x-team": s });
  (async () => {
    for (const [name, member] of NAMES.slice(secrets.length)) {
      if (stop) return;
      const r = await api<{ secret: string }>(`${G}/join`, { json: { name, member } }).catch(() => null);
      if (r) sessionStorage.setItem(place(code), JSON.stringify((secrets = [...secrets, r.secret])));
    }
  })();
  const every = setInterval(() => {
    const v = look();
    if (!v || v.held || secrets.length < NAMES.length) return;
    const now = `${v.seq}`;
    if (now === step) return;
    step = now;
    timers.splice(0).forEach(clearTimeout);
    secrets.forEach((s, i) => {
      const later = (ms: number, path: string, json: unknown) => timers.push(setTimeout(() => api(`${G}/${path}`, { json, headers: as(s) }).catch(() => {}), ms));
      const q = v.question;
      if (["lobby", "intro", "lastcall"].includes(v.phase) || v.isBreak) later(1500 + i * 900, "ready", { seq: v.seq });
      if (v.phase === "question" && q) {
        const value = q.type === "choice" ? pick(q.options ?? [""]) : q.type === "bool" ? pick(["ano", "ne"]) : q.type === "closest" ? String(Math.round(10 ** (1 + Math.random() * 2.5))) : "Nevíme";
        later(4000 + Math.random() * 7000, "answer", { qid: q.id, value, sent: true, by: NAMES[i][1] });
      }
      if (v.phase === "board" || v.phase === "final") later(2500 + Math.random() * 4000, "react", { e: pick(["👏", "😂", "😱", "🎄", "🔥"]) });
    });
  }, 700);
  return () => {
    stop = true;
    clearInterval(every);
    timers.forEach(clearTimeout);
  };
}
