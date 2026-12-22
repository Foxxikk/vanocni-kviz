"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      method: rest.method ?? (json !== undefined ? "POST" : "GET"),
      headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new ApiError(0, "Bez připojení. Zkontrolujte wifi nebo data.");
  }
  if (res.status === 204) return null as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Server neodpovídá. Zkuste to znovu.");
  return data as T;
}

interface Opts {
  role: "screen" | "team" | "host";
  headers?: Record<string, string>;
  every: number;
  enabled?: boolean;
}

/** Drží stav hry aktuální. Server posílá data jen při změně verze, jinak prázdnou odpověď. */
export function useGame<T extends { v: number; now: number }>(code: string, { role, headers, every, enabled = true }: Opts) {
  const [view, setView] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const offset = useRef(0);
  const version = useRef<number | null>(null);
  const headerKey = JSON.stringify(headers ?? {});

  const refresh = useCallback(async () => {
    const v = version.current;
    try {
      const data = await api<T | null>(`/api/games/${code}?role=${role}${v === null ? "" : `&v=${v}`}`, { headers: JSON.parse(headerKey) });
      // odpovědi se mohou předběhnout, starší verze se zahodí
      if (data && (version.current === null || data.v >= version.current)) {
        version.current = data.v;
        offset.current = data.now - Date.now();
        setView(data);
      }
      setError(null);
    } catch (e) {
      setError(e as ApiError);
    }
  }, [code, role, headerKey]);

  useEffect(() => {
    if (!enabled) return;
    version.current = null;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await refresh();
      if (!stop) timer = setTimeout(loop, document.hidden ? every * 6 : every * (0.9 + Math.random() * 0.2));
    };
    loop();
    const wake = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [refresh, every, enabled]);

  return { view, error, refresh, offset };
}

/** Zbývající vteřiny do termínu podle hodin serveru, null když se nic neodpočítává. */
export function useLeft(deadline: number | null | undefined, offset: { current: number }): number | null {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const t = setInterval(() => tick((x) => x + 1), 200);
    return () => clearInterval(t);
  }, [deadline]);
  if (!deadline) return null;
  return Math.max(0, (deadline - (Date.now() + offset.current)) / 1000);
}

/** Nenechá displej zhasnout. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const take = async () => {
      if (document.hidden || gone) return;
      lock = await navigator.wakeLock.request("screen").catch(() => null);
      if (gone) lock?.release().catch(() => {});
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", take);
      lock?.release().catch(() => {});
    };
  }, [active]);
}

export const store = {
  get(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null) {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* soukromý režim: údaje vydrží do zavření stránky */
    }
  },
};

/** Bodů, body, bod. */
export const points = (n: number) => `${n} ${Math.abs(n) === 1 ? "bod" : Math.abs(n) >= 2 && Math.abs(n) <= 4 ? "body" : "bodů"}`;
/** Tvar slova podle počtu: 1 kolo, 2 kola, 5 kol. */
export const count = (n: number, one: string, few: string, many: string) => `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
export const questionsWord = (n: number) => count(n, "otázka", "otázky", "otázek");
export const teamsWord = (n: number) => `${n} ${n === 1 ? "tým" : n >= 2 && n <= 4 ? "týmy" : "týmů"}`;

/** Jednopísmenné předložky a spojky nesmí zůstat na konci řádku. */
export const nb = (s: string) => s.replace(/(^|[\s(„])([ksvzouaiKSVZOUAI])\s+/g, "$1$2\u00a0");
