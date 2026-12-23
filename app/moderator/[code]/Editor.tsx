"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, count as words, questionsWord } from "@/lib/client";
import { MELODIES, playTrack } from "@/lib/sound";
import { clipKey, LINES } from "@/lib/hlas";
import { knownClips } from "@/lib/voice";
import type { HostView, QType, Question, Round } from "@/lib/types";

const TYPES: Record<QType, string> = { choice: "Výběr z možností", text: "Psaná odpověď", bool: "Pravda, nebo lež", closest: "Odhad čísla" };
const uid = () => Math.random().toString(36).slice(2, 10);

export default function Editor({ view, code, headers, refresh }: { view: HostView; code: string; headers: Record<string, string>; refresh: () => Promise<void> }) {
  const [rounds, setRounds] = useState<Round[]>(view.rounds);
  const [open, setOpen] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [clips, setClips] = useState<Set<string> | null>(null);
  useEffect(() => void knownClips().then(setClips), []);
  const [conflict, setConflict] = useState(false);
  const rev = useRef(view.roundsRev);
  const latest = useRef(rounds);
  const dirty = useRef(false);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = useCallback(async () => {
    if (saving.current || !dirty.current) return;
    saving.current = true;
    dirty.current = false;
    setStatus("Ukládám…");
    try {
      const r = await api<{ rev: number }>(`/api/games/${code}/rounds`, { method: "PUT", json: { rounds: latest.current, rev: rev.current }, headers });
      rev.current = r.rev;
      setStatus("Uloženo");
      refresh();
    } catch (e) {
      const err = e as ApiError;
      setStatus(err.message);
      if (err.status === 409) setConflict(true);
      else {
        dirty.current = true;
        timer.current = setTimeout(save, 2500);
      }
    }
    saving.current = false;
    if (dirty.current && !timer.current) save();
  }, [code, headers, refresh]);

  const change = (fn: (r: Round[]) => Round[]) => {
    const next = fn(latest.current);
    latest.current = next;
    setRounds(next);
    dirty.current = true;
    setStatus("Neuloženo");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      save();
    }, 700);
  };
  // odchod z karty nesmí zahodit rozepsanou otázku
  useEffect(() => () => {
    clearTimeout(timer.current);
    save();
  }, [save]);

  const setRound = (id: string, p: Partial<Round>) => change((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));
  const setQ = (rid: string, qid: string, p: Partial<Question>) => change((rs) => rs.map((r) => (r.id === rid ? { ...r, questions: r.questions.map((q) => (q.id === qid ? { ...q, ...p } : q)) } : r)));
  const move = <T,>(a: T[], i: number, d: number) => {
    const b = [...a];
    if (i + d < 0 || i + d >= b.length) return a;
    [b[i], b[i + d]] = [b[i + d], b[i]];
    return b;
  };
  const on = rounds.filter((r) => r.enabled && !r.tiebreak);
  const count = on.reduce((s, r) => s + r.questions.length, 0);

  return (
    <div className="editor">
      <div className="ed-head">
        <h2>Otázky</h2>
        <p>V kvízu {on.length === 1 ? "je" : on.length < 5 && on.length ? "jsou" : "je"} {words(on.length, "kolo", "kola", "kol")} a {questionsWord(count)}, i s opravováním to vyjde zhruba na {Math.round((count * 1.6 + on.length * 6) / 5) * 5} minut.</p>
        <span className={`ed-status${conflict ? " err" : ""}`} aria-live="polite">{status}</span>
        {conflict && <button className="btn red small" onClick={() => { rev.current = view.roundsRev; latest.current = view.rounds; setRounds(view.rounds); setConflict(false); setStatus(""); }}>Načíst aktuální otázky</button>}
      </div>
      {rounds.map((r, ri) => (
        <section key={r.id} className={`ed-round${r.enabled ? "" : " off"}`}>
          <header>
            <label className="switch"><input type="checkbox" checked={r.enabled} onChange={(e) => setRound(r.id, { enabled: e.target.checked })} /><span>{r.enabled ? "Hraje se" : "Vynechat"}</span></label>
            <button className="ed-title" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>
              <b>{r.title || "Kolo bez názvu"}</b>
              <small>{r.tiebreak ? "jen při shodě bodů" : r.generated && !r.questions.length ? "složí se na startu z vět hráčů" : questionsWord(r.questions.length)}</small>
            </button>
            {!r.tiebreak && (
              <>
                <button className="icon" aria-label="Posunout kolo výš" onClick={() => change((rs) => move(rs, ri, -1))}>↑</button>
                <button className="icon" aria-label="Posunout kolo níž" onClick={() => change((rs) => move(rs, ri, 1))}>↓</button>
              </>
            )}
          </header>
          {open === r.id && (
            <div className="ed-body">
              <div className="ed-grid">
                <label>Název kola<input value={r.title} maxLength={60} onChange={(e) => setRound(r.id, { title: e.target.value })} /></label>
                <label>Vteřin na otázku<input type="number" min={0} max={600} value={r.seconds} onChange={(e) => setRound(r.id, { seconds: Number(e.target.value) })} /></label>
                <label className="wide">Úvod, který uvidí týmy<input value={r.intro} maxLength={240} onChange={(e) => setRound(r.id, { intro: e.target.value })} /></label>
              </div>
              {r.generated && <p className="hint">Tohle kolo vznikne samo. Hráči před startem na telefonu dopíšou každý jednu větu o sobě a ostatní hádají autora.</p>}
              {r.questions.map((q, qi) => (
                <QuestionForm
                  key={q.id} q={q} n={qi + 1} mute={!!clips?.size && !r.generated && !clips.has(clipKey(LINES.question(q.type, q.text, q.options)))} code={code} headers={headers}
                  set={(p) => setQ(r.id, q.id, p)}
                  up={() => setRound(r.id, { questions: move(r.questions, qi, -1) })}
                  down={() => setRound(r.id, { questions: move(r.questions, qi, 1) })}
                  remove={r.tiebreak ? undefined : () => setRound(r.id, { questions: r.questions.filter((x) => x.id !== q.id) })}
                />
              ))}
              {!r.tiebreak && !r.generated && (
                <div className="row">
                  <button className="btn dark" onClick={() => setRound(r.id, { questions: [...r.questions, { id: uid(), type: "text", text: "", answer: "" }] })}>Přidat otázku</button>
                  <Confirm label="Smazat celé kolo" sure="Opravdu smazat kolo" run={() => change((rs) => rs.filter((x) => x.id !== r.id))} />
                </div>
              )}
            </div>
          )}
        </section>
      ))}
      <button className="btn dark" onClick={() => { const id = uid(); change((rs) => { const i = rs.findIndex((x) => x.tiebreak); const at = i < 0 ? rs.length : i; return [...rs.slice(0, at), { id, title: "Nové kolo", intro: "", seconds: 45, enabled: true, questions: [] }, ...rs.slice(at)]; }); setOpen(id); }}>Přidat kolo</button>
    </div>
  );
}

function Confirm({ label, sure, run }: { label: string; sure: string; run: () => void }) {
  const [ask, setAsk] = useState(false);
  return ask
    ? <button className="btn red small" onClick={run} onBlur={() => setAsk(false)}>{sure}</button>
    : <button className="link" onClick={() => setAsk(true)}>{label}</button>;
}

function QuestionForm({ q, n, mute, set, up, down, remove, code, headers }: {
  q: Question; n: number; mute: boolean; set: (p: Partial<Question>) => void; up: () => void; down: () => void; remove?: () => void; code: string; headers: Record<string, string>;
}) {
  const [note, setNote] = useState("");
  const [accept, setAccept] = useState((q.accept ?? []).join(", "));

  async function upload(file: File | undefined, kind: "image" | "audio") {
    if (!file) return;
    setNote("Nahrávám…");
    try {
      const body = kind === "image" ? await shrink(file) : file;
      const r = await api<{ id: string }>(`/api/games/${code}/media`, { method: "POST", body, headers: { ...headers, "content-type": body.type } });
      set(kind === "image" ? { image: r.id } : { audio: `media:${r.id}` });
      setNote("");
    } catch (e) {
      setNote((e as Error).message);
    }
  }

  const options = q.options ?? [];
  return (
    <article className="ed-q">
      <header>
        <b>{n}.</b>
        <select value={q.type} aria-label="Typ otázky" onChange={(e) => {
          const type = e.target.value as QType;
          set({ type, options: type === "choice" ? (options.length ? options : ["", "", "", ""]) : undefined, answer: type === "bool" ? "ano" : q.type === "bool" ? "" : q.answer });
        }}>
          {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span className="grow" />
        <button className="icon" aria-label="Posunout otázku výš" onClick={up}>↑</button>
        <button className="icon" aria-label="Posunout otázku níž" onClick={down}>↓</button>
        {remove && <Confirm label="Smazat" sure="Opravdu smazat" run={remove} />}
      </header>
      <label>Znění<textarea rows={2} value={q.text} maxLength={300} onChange={(e) => set({ text: e.target.value })} /></label>
      {mute && q.text && <p className="hint">Tuhle otázku hlas v televizi nepřečte, nahrané má jen původní otázky. Na plátně se ukáže normálně.</p>}

      {q.type === "choice" && (
        <fieldset>
          <legend>Možnosti, správnou označte</legend>
          {options.map((o, i) => (
            <div key={i} className="opt-row">
              <input type="radio" name={`ok-${q.id}`} checked={!!o && q.answer === o} disabled={!o} onChange={() => set({ answer: o })} aria-label={`Možnost ${"ABCDEF"[i]} je správná`} />
              <span>{"ABCDEF"[i]}</span>
              <input value={o} maxLength={80} aria-label={`Možnost ${"ABCDEF"[i]}`} onChange={(e) => set({ options: options.map((x, j) => (j === i ? e.target.value : x)), answer: q.answer === o && o ? e.target.value : q.answer })} />
              {options.length > 2 && <button className="icon" aria-label={`Odebrat možnost ${"ABCDEF"[i]}`} onClick={() => set({ options: options.filter((_, j) => j !== i), answer: q.answer === o ? "" : q.answer })}>×</button>}
            </div>
          ))}
          {options.length < 6 && <button className="link" onClick={() => set({ options: [...options, ""] })}>Přidat možnost</button>}
        </fieldset>
      )}
      {q.type === "bool" && (
        <label>Správně je<select value={q.answer} onChange={(e) => set({ answer: e.target.value })}><option value="ano">Pravda</option><option value="ne">Lež</option></select></label>
      )}
      {q.type === "text" && (
        <div className="ed-grid">
          <label>Správná odpověď<input value={q.answer} maxLength={120} onChange={(e) => set({ answer: e.target.value })} /></label>
          <label>Uznat i (oddělte čárkou)<input value={accept} onChange={(e) => { setAccept(e.target.value); set({ accept: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }); }} /></label>
        </div>
      )}
      {q.type === "closest" && (
        <div className="ed-grid">
          <label>Správné číslo<input inputMode="decimal" value={q.answer} maxLength={20} onChange={(e) => set({ answer: e.target.value })} /></label>
          <label>Jednotka<input value={q.unit ?? ""} maxLength={20} placeholder="km, let…" onChange={(e) => set({ unit: e.target.value })} /></label>
        </div>
      )}
      <label>Zajímavost po odhalení<input value={q.note ?? ""} maxLength={300} onChange={(e) => set({ note: e.target.value })} /></label>

      <div className="ed-media">
        <label className="emoji-in">Emoji<input value={q.emoji ?? ""} maxLength={40} onChange={(e) => set({ emoji: e.target.value })} /></label>
        <div>
          {q.image ? <><img src={`/api/media/${q.image}`} alt="Náhled obrázku" /><button className="link" onClick={() => set({ image: undefined })}>Odebrat fotku</button></>
            : <label className="file">Nahrát fotku<input type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0], "image")} /></label>}
        </div>
        <div>
          <label>Hudba
            <select value={q.audio?.startsWith("media:") ? q.audio : q.audio ?? ""} onChange={(e) => set({ audio: e.target.value || undefined })}>
              <option value="">Žádná</option>
              {q.audio?.startsWith("media:") && <option value={q.audio}>Nahraný soubor</option>}
              {Object.entries(MELODIES).map(([k, m]) => <option key={k} value={k}>{m.name}</option>)}
            </select>
          </label>
          {q.audio && <button className="link" onClick={() => playTrack(q.audio!).catch(() => setNote("Tenhle soubor se nepodařilo přehrát."))}>Přehrát</button>}
          <label className="file">Nahrát vlastní zvuk<input type="file" accept="audio/*" onChange={(e) => upload(e.target.files?.[0], "audio")} /></label>
        </div>
      </div>
      {note && <p className="hint" role="status">{note}</p>}
    </article>
  );
}

/** Fotky z mobilu mívají i 10 MB, na plátno stačí 1600 px. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bmp) throw new Error("Tenhle obrázek prohlížeč neumí otevřít. Zkuste JPG nebo PNG.");
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Fotku se nepodařilo zmenšit."))), "image/jpeg", 0.85));
}
