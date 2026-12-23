"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Path } from "@/components/Game";
import { Qr } from "@/components/Qr";
import { api, points, store, teamsWord, useGame, useLeft, useWakeLock } from "@/lib/client";
import { DEFAULT_VOICE, VOICES } from "@/lib/hlas";
import { MELODIES, playTrack, stopAudio } from "@/lib/sound";
import { COLORS } from "@/lib/teams";
import type { HostView, Question } from "@/lib/types";
import { hush, sample } from "@/lib/voice";
import Editor from "./Editor";

export type Send = (action: string, extra?: Record<string, unknown>) => Promise<boolean>;

export default function Host({ code }: { code: string }) {
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const k = new URLSearchParams(location.hash.slice(1)).get("k");
    if (k) {
      store.set(`kviz:klic:${code}`, k);
      store.set("kviz:posledni", code);
      // klíč nesmí zůstat v adresním řádku, moderátor často sdílí obrazovku
      history.replaceState(null, "", location.pathname);
    }
    setKey(k ?? store.get(`kviz:klic:${code}`));
  }, [code]);
  if (key === undefined) return <main className="host" />;
  if (!key) return <NoAccess />;
  return <Desk code={code} hostKey={key} />;
}

function NoAccess() {
  return (
    <main className="host center">
      <h1>Tady moderuje někdo jiný</h1>
      <p>Otevřete kvíz odkazem moderátora, nebo na zařízení, kde kvíz vznikl.</p>
      <a className="btn dark" href="/">Na úvod</a>
    </main>
  );
}

function Desk({ code, hostKey }: { code: string; hostKey: string }) {
  const headers = useMemo(() => ({ "x-key": hostKey }), [hostKey]);
  const { view, error, refresh, offset } = useGame<HostView>(code, { role: "host", headers, every: 1000 });
  const [tab, setTab] = useState<"hra" | "otazky" | "tymy">("hra");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const lock = useRef(false);
  useWakeLock(true);

  const send: Send = useCallback(async (action, extra = {}) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setMsg("");
    let ok = true;
    try {
      await api(`/api/games/${code}/host`, { json: { action, ...extra }, headers });
    } catch (e) {
      ok = false;
      setMsg((e as Error).message);
    }
    await refresh();
    lock.current = false;
    setBusy(false);
    return ok;
  }, [code, headers, refresh]);

  const [peek, setPeek] = useState(false);
  const seq = view?.seq;
  useEffect(() => {
    if (tab !== "hra") return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,select,button,a")) return;
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        send("next", { seq });
      }
      if (e.key === "ArrowLeft" || e.key === "PageUp") send("prev", { seq });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [send, seq, tab]);

  if (error?.status === 403) return <NoAccess />;
  if (!view) return <main className="host center"><p>{error ? error.message : "Načítám kvíz…"}</p></main>;

  return (
    <main className="host">
      <header className="h-top">
        <h1>{view.title}</h1>
        <nav role="tablist" aria-label="Části moderátora">
          {([["hra", "Hra"], ["otazky", "Otázky"], ["tymy", `Týmy (${view.teams.length})`]] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
        <div className="h-links">
          <a href={`/platno/${code}`} target="_blank" rel="noreferrer">Otevřít plátno</a>
          <a href={`/tisk/${code}`} target="_blank" rel="noreferrer">Tisk QR kódů</a>
        </div>
      </header>
      {error && <p className="err bar" role="status">{error.message} Zkouším se připojit znovu.</p>}
      {view.phase !== "lobby" && <Path path={view.path} at={view.phase === "final" ? view.path.length : view.roundNo ? view.roundNo - 1 : view.path.length} done={view.phase === "board"} />}
      {tab === "hra" && (view.phase === "lobby"
        ? <Harbor view={view} send={send} busy={busy} offset={offset} code={code} hostKey={hostKey} openQuestions={() => setTab("otazky")} />
        : view.auto && !peek ? <AutoDesk view={view} send={send} busy={busy} offset={offset} peek={() => setPeek(true)} />
          : <Stage view={view} send={send} busy={busy} offset={offset} />)}
      {tab === "otazky" && (view.auto && !peek
        ? <Spoiler open={() => setPeek(true)} />
        : <Editor view={view} code={code} headers={headers} refresh={refresh} />)}
      {tab === "tymy" && <Teams view={view} send={send} busy={busy} />}
      {tab === "hra" && (
        <footer className="h-foot">
          {msg && <p className="err" role="alert">{msg}</p>}
          <button className="btn ghost-dark" disabled={busy || !view.hasPrev} onClick={() => send("prev", { seq: view.seq })}>Zpět</button>
          {view.tie && <button className="btn red" disabled={busy} onClick={() => send("tiebreak", { seq: view.seq })}>Rozstřel</button>}
          {view.auto && view.phase !== "lobby" && view.hasNext && <button className="btn ghost-dark" disabled={busy} onClick={() => send(view.held ? "resume" : "hold")}>{view.held ? "Pokračovat" : "Pauza"}</button>}
          <button className="btn dark big" disabled={busy || !view.hasNext || (view.phase === "lobby" && (!view.teams.length || view.problems.length > 0))} onClick={() => send("next", { seq: view.seq })}>
            {view.auto && view.phase === "lobby" ? "Začít hned" : view.auto && view.hasNext ? "Přeskočit čekání" : view.steps?.label ?? "Konec kvízu"}
          </button>
        </footer>
      )}
    </main>
  );
}

const answerText = (q: Question) => (q.type === "bool" ? (q.answer === "ano" ? "Pravda" : "Lež") : `${q.answer}${q.unit ? ` ${q.unit}` : ""}`);

/** Příprava: tři kroky, které stačí odškrtat. */
function Harbor({ view, send, busy, offset, code, hostKey, openQuestions }: { view: HostView; send: Send; busy: boolean; offset: { current: number }; code: string; hostKey: string; openQuestions: () => void }) {
  const next = useLeft(view.nextAt, offset);
  const [opened, setOpened] = useState(false);
  useEffect(() => hush, []);
  const auto = view.auto;
  const set = (p: Partial<NonNullable<HostView["auto"]>>) => send("auto", { on: true, expect: 4, pause: 5, voice: true, ...auto, ...p });
  const total = view.rounds.filter((r) => r.enabled && !r.tiebreak).reduce((s, r) => s + Math.min(view.limit || 99, r.questions.length), 0);
  const flexible = view.rounds.flatMap((r) => (r.enabled ? r.questions : [])).filter((q) => q.accept && (q.options?.length ?? 0) > 1);
  const minutes = estimate(view);
  const typing = flexible.some((q) => q.type === "text");
  const steps = [
    { ok: opened, title: "Otevřete plátno na televizi", body: <><p>Notebook připojte k televizi a na plátně klepněte na Spustit plátno.</p><a className="btn red" href={`/platno/${code}`} target="_blank" rel="noreferrer" onClick={() => setOpened(true)}>Otevřít plátno</a></> },
    { ok: view.teams.length > 0 && view.teams.length >= (auto?.expect ?? 1), title: view.teams.length ? `Připojeno: ${teamsWord(view.teams.length)}` : "Nechte týmy naskenovat QR kód", body: view.teams.length
      ? <ul className="crew-list">{view.hostTeams.map((t) => <li key={t.id}><i style={{ background: COLORS[t.color] }} /><b>{t.emoji} {t.name}</b> <span>{t.members.join(", ") || "bez telefonu"}</span>{auto && view.ready.includes(t.id) && <em>připraveni</em>}</li>)}</ul>
      : <p>Kód svítí na plátně. Kartičky na stoly najdete v tisku.</p> },
    { ok: !view.problems.length, title: view.problems.length ? "Doplňte otázky" : `Otázky jsou připravené (${total})`, body: view.problems.length
      ? <><ul className="problems">{view.problems.slice(0, 4).map((p) => <li key={p}>{p}</li>)}</ul><button className="btn red" onClick={openQuestions}>Otevřít otázky</button></>
      : <button className="link" onClick={openQuestions}>Upravit otázky nebo přidat vlastní</button> },
    ...(view.noteCount === null ? [] : [{ ok: view.noteCount >= 3, title: `Svou větu napsalo: ${view.noteCount} z ${view.teams.reduce((s, t) => s + t.members.length, 0)} lidí`, body: <p>Každý na telefonu dopíše jednu větu o sobě a v jednom kole ostatní hádají, kdo ji napsal. Když se jich nesejdou aspoň tři, kolo se přeskočí.</p> }]),
  ];
  return (
    <div className="harbor-desk">
      <section>
        <h2>Než začnete</h2>
        <ol className="steps">
          {steps.map((x, i) => <li key={i} className={x.ok ? "ok" : ""}><i>{x.ok ? "✓" : i + 1}</i><div><h3>{x.title}</h3>{x.body}</div></li>)}
        </ol>
      </section>
      <section className="settings">
        <h2>Kdo řídí hru?</h2>
        <div className="modes" role="group" aria-label="Kdo řídí hru">
          <button aria-pressed={!!auto} disabled={busy} onClick={() => !auto && set({})}><b>Hra běží sama</b><span>Čas, body i čtení otázek obstará televize.</span></button>
          <button aria-pressed={!auto} disabled={busy} onClick={() => auto && send("auto", { on: false })}><b>Moderátor</b><span>Každý krok potvrdíte vy.</span></button>
        </div>
        {auto && (
          <div className="auto-set">
            <Stepper label="Kolik týmů čekáme" value={auto.expect} min={1} max={12} disabled={busy} set={(expect) => set({ expect })} />
            <Stepper label="Přestávka v polovině" unit="min" value={auto.pause} min={0} max={30} by={5} disabled={busy} set={(pause) => set({ pause })} />
            <label className="check"><input type="checkbox" checked={auto.voice} disabled={busy} onChange={(e) => set({ voice: e.target.checked })} /><span>Televize čte otázky nahlas</span></label>
            {auto.voice && (
              <div className="voices" role="group" aria-label="Hlas moderátorky">
                {VOICES.map((v) => (
                  <button key={v.id} aria-pressed={(auto.speaker ?? DEFAULT_VOICE) === v.id} disabled={busy} onClick={() => { sample(v.id); if ((auto.speaker ?? DEFAULT_VOICE) !== v.id) set({ speaker: v.id }); }}>
                    <b>{v.name}</b><span>▶ ukázka</span>
                  </button>
                ))}
              </div>
            )}
            <p className="hint">Odpočet se spustí, jakmile se připojí {teamsWord(auto.expect)}, a zkrátí se, když všichni na telefonu potvrdí, že jsou připravení. {next !== null && <b>Start za {Math.ceil(next)} s.</b>}</p>
          </div>
        )}
        <div className="auto-set">
          <h2>Jak se bude hrát?</h2>
          <Choice label="Délka večera" value={view.limit} set={(limit) => send("length", { limit })} disabled={busy} options={[[3, "Krátký", "3 otázky z kola"], [5, "Střední", "5 otázek z kola"], [0, "Celý", "všechny otázky"]]} />
          <p className="hint"><b>Vyjde to asi na {duration(minutes)}.</b> Když začnete teď, skončíte kolem {new Date(Date.now() + minutes * 60000).toLocaleTimeString("cs-CZ", { hour: "numeric", minute: "2-digit" })}.</p>
          <Choice label="Tempo" value={view.pace} set={(pace) => send("pace", { pace })} disabled={busy} options={[[1.4, "Klidné", "víc času"], [1, "Běžné", "akorát"], [0.7, "Svižné", "míň času"]]} />
          <label className="check"><input type="checkbox" checked={typing} disabled={busy} onChange={(e) => send("typing", { on: e.target.checked })} /><span>Psané odpovědi<small>U {flexible.length} otázek hráči píšou místo výběru z A až D. Těžší, ale zábavnější.</small></span></label>
          <label className="check"><input type="checkbox" checked={view.noteCount !== null} disabled={busy} onChange={(e) => send("personal", { on: e.target.checked })} /><span>Kolo Kdo to napsal?<small>Každý před startem napíše na telefonu větu o sobě a ostatní hádají autora.</small></span></label>
        </div>
        <HostLink code={code} hostKey={hostKey} />
      </section>
    </div>
  );
}

/** Odhad délky v minutách podle čtení nahlas a obvyklého přemýšlení. */
function estimate(v: HostView): number {
  const read = (...t: (string | undefined)[]) => t.join(" ").length / 11;
  let s = 90;
  const rounds = v.rounds.filter((r) => r.enabled && !r.tiebreak && (r.questions.length || r.generated));
  for (const r of rounds) {
    const qs = r.questions.slice(0, v.limit || undefined);
    const n = qs.length || Math.min(v.limit || 8, 8);
    s += 75 + n * 30 * v.pace + n * 9;
    for (const q of qs) s += read(q.text, ...(q.options ?? []), q.answer, q.note);
  }
  if (!v.auto) s *= 1.25;
  return Math.round((s / 60 + (v.auto && rounds.length >= 3 ? v.auto.pause : 0)) / 5) * 5;
}
const duration = (m: number) => (m < 60 ? `${m} minut` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

function Choice({ label, value, options, set, disabled }: { label: string; value: number; options: [number, string, string][]; set: (v: number) => void; disabled: boolean }) {
  return (
    <div>
      <b>{label}</b>
      <div className="voices" role="group" aria-label={label}>
        {options.map(([v, name, note]) => <button key={v} aria-pressed={value === v} disabled={disabled} onClick={() => value !== v && set(v)}><b>{name}</b><span>{note}</span></button>)}
      </div>
    </div>
  );
}

function Stepper({ label, value, min, max, by = 1, unit = "", set, disabled }: { label: string; value: number; min: number; max: number; by?: number; unit?: string; set: (n: number) => void; disabled: boolean }) {
  return (
    <div className="stepper">
      <span>{label}</span>
      <button disabled={disabled || value <= min} aria-label={`${label}: méně`} onClick={() => set(Math.max(min, value - by))}>−</button>
      <b>{value === 0 ? "žádná" : `${value}${unit && ` ${unit}`}`}</b>
      <button disabled={disabled || value >= max} aria-label={`${label}: více`} onClick={() => set(Math.min(max, value + by))}>+</button>
    </div>
  );
}

function Spoiler({ open }: { open: () => void }) {
  return (
    <div className="spoiler">
      <h2>Pozor, tady jsou správné odpovědi</h2>
      <p>Hra běží sama, takže nejspíš hrajete taky. Otevřete to, jen když chcete něco upravit.</p>
      <button className="btn dark" onClick={open}>Stejně otevřít</button>
    </div>
  );
}

/** Auto mod: ovládání bez prozrazení odpovědí, aby mohl hrát i ten, kdo hru spustil. */
function AutoDesk({ view, send, busy, offset, peek }: { view: HostView; send: Send; busy: boolean; offset: { current: number }; peek: () => void }) {
  const next = useLeft(view.nextAt, offset);
  const what = { lobby: "", intro: "Představuje se kolo", question: `Otázka ${view.q + 1} z ${view.round?.count}`, lastcall: "Týmy kontrolují odpovědi", marking: "Počítají se body", reveal: `Odpověď ${view.q + 1} z ${view.round?.count}`, board: view.isBreak ? "Přestávka" : "Průběžné pořadí", final: "Vyhlášení" }[view.phase];
  const waits = ["intro", "question", "lastcall"].includes(view.phase) || view.isBreak;
  return (
    <div className="auto-desk">
      <p className="h-kick">{view.round?.title ?? "Finále"}</p>
      <h2>{what}</h2>
      <p className="big-count">{view.held ? "Hra stojí" : next === null ? "Dohráno" : `Dál za ${Math.ceil(next)} s`}</p>
      {waits && <p>Hotovo má {view.ready.length} z {view.teams.length} týmů. Až budou všichni, jede se hned dál.</p>}
      <div className="row">
        <button className="btn ghost-dark" disabled={busy || !view.nextAt} onClick={() => send("time")}>Přidat 30 s</button>
        <button className="btn ghost-dark" disabled={busy} onClick={() => send("auto", { on: false })}>Převzít řízení</button>
        <button className="link" onClick={peek}>Ukázat odpovědi a opravit body</button>
        {view.phase === "final" && !view.hasNext && <a className="btn red" href={`/diplom/${view.code}`} target="_blank" rel="noreferrer">Vytisknout diplomy</a>}
      </div>
    </div>
  );
}

function Stage({ view, send, busy, offset }: { view: HostView; send: Send; busy: boolean; offset: { current: number } }) {
  const round = view.rounds.find((r) => r.id === view.round?.id);
  const q = round && (view.phase === "question" || view.phase === "reveal") ? round.questions[view.q] : null;
  const left = useLeft(view.phase === "question" || view.phase === "lastcall" ? view.deadline : null, offset);

  return (
    <div className="stage">
      <section className="h-main">
        {view.phase === "intro" && round && (
          <>
            <p className="h-kick">{view.roundNo}. kolo z {view.roundCount}</p>
            <h2>{round.title}</h2>
            <p className="read">{round.intro}</p>
          </>
        )}
        {q && round && (
          <>
            <p className="h-kick">{round.title}, otázka {view.q + 1} z {round.questions.length}</p>
            <h2 className="read">{q.text}</h2>
            {q.emoji && <p className="h-emoji">{q.emoji}</p>}
            {q.image && <img className="h-img" src={`/api/media/${q.image}`} alt="Obrázek k otázce" />}
            {q.options && <p>{q.options.map((o, i) => `${"ABCDEF"[i]}) ${o}`).join("   ")}</p>}
            {q.audio && view.phase === "question" && (
              <div className="row">
                <button className="btn red" disabled={busy} onClick={() => send("play")}>{view.play ? "Přehrát znovu na plátně" : "Přehrát na plátně"}</button>
                <button className="btn ghost-dark" onClick={() => playTrack(q.audio!)}>Přehrát tady</button>
                <button className="btn ghost-dark" onClick={stopAudio}>Ztlumit tady</button>
              </div>
            )}
            <div className="answer-card">
              <span>Správně</span>
              <b>{answerText(q)}</b>
              {q.audio && MELODIES[q.audio] && <p>Hraje {MELODIES[q.audio].name}.</p>}
              {q.note && <p>{q.note}</p>}
            </div>
          </>
        )}
        {view.phase === "lastcall" && <><h2>Týmy kontrolují odpovědi</h2><p>Po doběhnutí času se listy samy uzavřou. Můžete je uzavřít i dřív, nebo přidat čas.</p></>}
        {view.phase === "marking" && <><h2>Projděte odpovědi</h2><p>Aplikace opravila, co poznala. Zvýrazněné odpovědi neuznala, ale někdo tam něco napsal. Klepnutím na odpověď ji uznáte, nebo zamítnete. Otázky, kde je jasno, jsou sbalené.</p></>}
        {(view.phase === "board" || view.phase === "final") && (
          <>
            <h2>{view.phase === "board" ? `Pořadí po ${view.roundNo}. kole` : "Vyhlášení"}</h2>
            {view.phase === "final" && <p>Pořadí vidíte jen vy. Na plátně se odkrývá od třetího místa.</p>}
            <ol className="h-board">
              {view.board.map((b) => {
                const t = view.teams.find((x) => x.id === b.teamId);
                return <li key={b.teamId}><span>{b.rank}.</span><b>{t?.emoji} {t?.name}</b><span>{points(b.total)}</span></li>;
              })}
            </ol>
            {view.phase === "final" && !view.hasNext && <p><a className="btn red" href={`/diplom/${view.code}`} target="_blank" rel="noreferrer">Vytisknout diplomy</a></p>}
            {view.tie && <p className="warn">Na stupních vítězů je shoda bodů. Spusťte rozstřel, nebo nechte týmy o místo se podělit.</p>}
          </>
        )}
        {left !== null && (
          <div className="row h-time">
            <b>{Math.ceil(left)} s</b>
            <button className="btn ghost-dark" disabled={busy} onClick={() => send("time")}>Přidat 30 s</button>
          </div>
        )}
      </section>

      <section className="h-side">
        {round && view.phase !== "intro" && (view.phase !== "board" || view.auto) ? (
          (view.phase === "marking" || view.phase === "lastcall" || view.phase === "board" ? round.questions : q ? [q] : []).map((x) => <Marks key={`${x.id}:${view.phase}`} q={x} n={round.questions.indexOf(x) + 1} view={view} send={send} fold={view.phase !== "question" && view.phase !== "reveal"} />)
        ) : (
          <div className="h-teams">
            <h3>{view.teams.length ? teamsWord(view.teams.length) : "Zatím žádný tým"}</h3>
            {view.hostTeams.map((t) => (
              <p key={t.id}><i style={{ background: COLORS[t.color] }} /><b>{t.emoji} {t.name}</b> <span>{t.members.join(", ") || "bez telefonu"}</span></p>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Marks({ q, n, view, send, fold }: { q: Question; n: number; view: HostView; send: Send; fold: boolean }) {
  const rows = view.marks[q.id] ?? [];
  const [edit, setEdit] = useState<string | null>(null);
  const [text, setText] = useState("");
  const show = (v: string) => (q.type === "bool" ? ({ ano: "Pravda", ne: "Lež" })[v] ?? v : v);
  const doubts = rows.filter((r) => q.type === "text" && r.value && !r.auto && r.override === null).length;
  const good = rows.filter((r) => r.ok).length;
  // jednou otevřená otázka zůstane otevřená, i když se všechno rozhodne
  const [open, setOpen] = useState(!fold || doubts > 0);
  if (!open) {
    return (
      <button className="mark-fold" onClick={() => setOpen(true)}>
        <b>{n}. {answerText(q)}</b>
        <span>uznáno {good} z {rows.length}</span>
      </button>
    );
  }
  return (
    <div className="marks">
      <h3>{n}. {answerText(q)}</h3>
      {rows.map((r) => {
        const t = view.teams.find((x) => x.id === r.teamId)!;
        const doubt = q.type === "text" && !!r.value && !r.auto && r.override === null;
        if (edit === r.teamId) {
          return (
            <form key={r.teamId} className="mark-edit" onSubmit={async (e) => {
              e.preventDefault();
              if (await send("setAnswer", { teamId: r.teamId, qid: q.id, value: text })) setEdit(null);
            }}>
              {q.type === "choice" || q.type === "bool" ? (
                <select value={text} onChange={(e) => setText(e.target.value)} aria-label={`Odpověď týmu ${t.name}`}>
                  <option value="">Bez odpovědi</option>
                  {(q.type === "bool" ? ["ano", "ne"] : q.options ?? []).map((o) => <option key={o} value={o}>{show(o)}</option>)}
                </select>
              ) : <input autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-label={`Odpověď týmu ${t.name}`} />}
              <button className="btn dark small">Uložit</button>
              <button type="button" className="btn ghost-dark small" onClick={() => setEdit(null)}>Zrušit</button>
            </form>
          );
        }
        return (
          <div key={r.teamId} className={`mark${doubt ? " doubt" : ""}`}>
            <i style={{ background: COLORS[t.color] }} />
            <span className="mark-team">{t.name}</span>
            <button
              className={`mark-val ${!r.value ? "empty" : r.ok ? "ok" : "no"}`}
              disabled={!r.value}
              aria-pressed={r.ok}
              title={r.ok ? "Klepnutím zamítnete" : "Klepnutím uznáte"}
              onClick={() => send("mark", { teamId: r.teamId, qid: q.id, ok: !r.ok })}
            >
              {show(r.value) || "bez odpovědi"}
              {r.value && <em>{q.type === "closest" ? `${r.points} b.` : r.ok ? "uznáno" : "neuznáno"}</em>}
            </button>
            <button className="link small" onClick={() => { setText(r.value); setEdit(r.teamId); }}>Přepsat</button>
          </div>
        );
      })}
    </div>
  );
}

function Teams({ view, send, busy }: { view: HostView; send: Send; busy: boolean }) {
  const [name, setName] = useState("");
  const [sure, setSure] = useState<string | null>(null);
  const [title, setTitle] = useState(view.title);
  const total = (id: string) => view.board.find((b) => b.teamId === id)?.total ?? 0;
  return (
    <div className="teams-tab">
      <h2>Týmy</h2>
      <p>Bonusový bod se hodí za zpěv u stolu, trestný za hledání na internetu.</p>
      <table>
        <thead><tr><th>Tým</th><th>Hráči</th><th>Body</th><th>Bonus</th><th /></tr></thead>
        <tbody>
          {view.hostTeams.map((t) => (
            <tr key={t.id}>
              <td><i style={{ background: COLORS[t.color] }} /><input defaultValue={t.name} maxLength={24} aria-label="Jméno týmu" onBlur={(e) => e.target.value.trim() && e.target.value !== t.name && send("rename", { teamId: t.id, name: e.target.value })} /></td>
              <td>{t.members.join(", ") || "bez telefonu"}{t.photo && <> <button className="link" disabled={busy} onClick={() => send("dropPhoto", { teamId: t.id })}>Smazat fotku</button></>}</td>
              <td>{total(t.id)}</td>
              <td className="bonus">
                <button disabled={busy} aria-label={`Ubrat bod týmu ${t.name}`} onClick={() => send("bonus", { teamId: t.id, delta: -1 })}>−</button>
                <span>{t.bonus}</span>
                <button disabled={busy} aria-label={`Přidat bod týmu ${t.name}`} onClick={() => send("bonus", { teamId: t.id, delta: 1 })}>+</button>
              </td>
              <td>
                {sure === t.id
                  ? <button className="btn red small" onClick={async () => { await send("removeTeam", { teamId: t.id }); setSure(null); }}>Opravdu odebrat i s body</button>
                  : <button className="link" onClick={() => setSure(t.id)}>Odebrat</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <form className="row" onSubmit={async (e) => { e.preventDefault(); if (await send("addTeam", { name })) setName(""); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Tým bez telefonu" aria-label="Jméno nového týmu" />
        <button className="btn dark" disabled={!name.trim() || busy}>Přidat tým</button>
      </form>
      <p className="hint">Týmu bez telefonu dejte papírový list z tisku a odpovědi za něj vepište při opravování tlačítkem Přepsat.</p>

      <h2>Kvíz</h2>
      <form className="row" onSubmit={(e) => { e.preventDefault(); send("title", { title }); }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} aria-label="Název kvízu" />
        <button className="btn ghost-dark" disabled={busy || title === view.title || !title.trim()}>Přejmenovat kvíz</button>
      </form>
      <h3>Začít od začátku</h3>
      <p>Po zkoušce nanečisto smaže odpovědi a body. Otázky zůstanou.</p>
      <div className="row">
        {sure === "reset" ? (
          <>
            <button className="btn red" onClick={async () => { await send("reset"); setSure(null); }}>Smazat body, týmy nechat</button>
            <button className="btn red" onClick={async () => { await send("reset", { teams: true }); setSure(null); }}>Smazat body i týmy</button>
            <button className="btn ghost-dark" onClick={() => setSure(null)}>Nechat být</button>
          </>
        ) : <button className="btn ghost-dark" onClick={() => setSure("reset")}>Vrátit kvíz na začátek</button>}
      </div>
    </div>
  );
}

function HostLink({ code, hostKey }: { code: string; hostKey: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}/moderator/${code}#k=${hostKey}`;
  return (
    <div className="hostlink">
      <h3>Ovládání z jiného zařízení</h3>
      <p>Kdo má tenhle odkaz, vidí odpovědi a řídí hru.</p>
      <div className="row">
        <button className="btn ghost-dark" onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => setOpen(true))}>{copied ? "Zkopírováno" : "Zkopírovat odkaz moderátora"}</button>
        <button className="btn ghost-dark" onClick={() => setOpen(!open)}>{open ? "Skrýt QR" : "Ukázat QR pro můj telefon"}</button>
      </div>
      {open && <div className="hostlink-qr"><Qr value={url} label="QR kód moderátora" /></div>}
    </div>
  );
}
