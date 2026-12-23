"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Letter, Ring } from "@/components/Game";
import { Qr } from "@/components/Qr";
import { Stage } from "@/components/Stage";
import { api, nb, points, store, teamsWord, useGame, useLeft, useWakeLock } from "@/lib/client";
import { isTrial, runBots } from "@/lib/bots";
import { DEFAULT_VOICE, boardStory, LINES, QUIPS, script } from "@/lib/hlas";
import { playTrack, sfx, startCarols, stopAudio, stopCarols, unlockAudio } from "@/lib/sound";
import { COLORS } from "@/lib/teams";
import type { PublicQuestion, ScreenView } from "@/lib/types";
import { hush, preload, say } from "@/lib/voice";

const RANKS = ["", "První", "Druhé", "Třetí"];

export default function Screen({ code }: { code: string }) {
  const { view, error, refresh, offset } = useGame<ScreenView>(code, { role: "screen", every: 850 });
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const left = useLeft(view?.phase === "question" || view?.phase === "lastcall" ? view.deadline : null, offset);
  const next = useLeft(view?.nextAt, offset);
  const total = useRef(60);
  const lastTick = useRef(-1);
  const played = useRef("");
  const talking = useRef<Promise<void>>(Promise.resolve());
  const [again, setAgain] = useState(false);
  const [idle, setIdle] = useState(true);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const move = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), 3000);
    };
    window.addEventListener("mousemove", move);
    return () => {
      clearTimeout(t);
      window.removeEventListener("mousemove", move);
    };
  }, []);
  useWakeLock(started);
  useEffect(() => setKey(store.get(`kviz:klic:${code}`)), [code]);

  const latest = useRef<ScreenView | null>(null);
  latest.current = view;
  const [trial, setTrial] = useState(false);
  useEffect(() => {
    if (!isTrial(code)) return;
    setTrial(true);
    return runBots(code, () => latest.current);
  }, [code]);

  const stage = view ? `${view.phase}:${view.round?.id}:${view.q}` : "";
  const voice = view?.auto?.voice && started ? view.auto.speaker ?? DEFAULT_VOICE : "";
  useEffect(() => {
    if (voice) preload(voice);
  }, [voice]);
  useEffect(() => {
    if (!view) return;
    stopAudio();
    hush();
    setPlaying(false);
    if (view.deadline) total.current = Math.max(1, Math.round((view.deadline - Date.now() - offset.current) / 1000));
    if (view.phase === "question") sfx.chime();
    if (view.phase === "lastcall" || view.phase === "intro") sfx.gong();
    if (view.phase === "reveal" || view.phase === "board") sfx.reveal();
    if (view.phase === "final" && view.q > 0) (view.shownRanks.includes(1) ? sfx.fanfare : sfx.reveal)();
    if (voice) talking.current = new Promise<void>((r) => setTimeout(r, 700)).then(() => say(voice, view.phase === "lobby" ? [LINES.welcome] : script(view)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, voice]);

  const count = view?.teams.length ?? 0, waves = view?.teams.reduce((s, t) => s + t.wave, 0) ?? 0;
  const seen = useRef({ count: 0, waves: 0 });
  useEffect(() => {
    if (voice && view?.phase === "lobby" && count > seen.current.count && seen.current.count > 0) {
      const line = QUIPS.joined[count % QUIPS.joined.length];
      talking.current = talking.current.then(() => (latest.current?.phase === "lobby" ? say(voice, [line]) : undefined));
    }
    if (count > seen.current.count || waves > seen.current.waves) sfx.splash();
    seen.current = { count, waves };
  }, [count, waves]);

  useEffect(() => {
    if (left !== null && left > total.current) total.current = left;
    const s = left === null ? -1 : Math.ceil(left);
    if (s !== lastTick.current && s > 0 && s <= 5 && !playing) sfx.tick();
    if (s === 0 && lastTick.current > 0) sfx.gong();
    lastTick.current = s;
  }, [left, playing]);

  const [music, setMusic] = useState(true);
  useEffect(() => setMusic(store.get("kviz:hudba") !== "0"), []);
  const calm = started && music && (view?.phase === "lobby" || (view?.phase === "board" && view.isBreak));
  useEffect(() => {
    if (calm) startCarols();
    else stopCarols();
  }, [calm]);
  useEffect(() => stopCarols, []);

  const audio = view?.question?.audio;
  const playKey = view && view.play > 0 && audio && started ? `${stage}:${view.play}` : "";
  useEffect(() => {
    if (!playKey || !audio || played.current === playKey) return;
    played.current = playKey;
    let t: ReturnType<typeof setTimeout>;
    let gone = false;
    // hudba počká, až hlasatel domluví
    talking.current.then(async () => {
      const len = gone ? 0 : await playTrack(audio).catch(() => 0);
      if (!len || gone) return;
      setPlaying(true);
      t = setTimeout(() => setPlaying(false), len * 1000);
    });
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [playKey, audio]);

  const headers = useMemo(() => ({ "x-key": key ?? "" }), [key]);
  const send = useCallback(async (action: string, seq?: number) => {
    await api(`/api/games/${code}/host`, { json: { action, seq }, headers }).catch(() => {});
    refresh();
  }, [code, headers, refresh]);

  // klávesnice i dálkové ovládání k prezentacím
  useEffect(() => {
    if (!key || !started) return;
    const onKey = (e: KeyboardEvent) => {
      const v = latest.current;
      if (!v || v.phase === "lobby" || e.repeat || e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest("a, button")) return;
      const over = v.phase === "final" && v.shownRanks.includes(1);
      if (e.key === " " && v.auto && !over) send(v.held ? "resume" : "hold");
      else if (!over && ["ArrowRight", "PageDown", " "].includes(e.key)) send("next", v.seq);
      else if (["ArrowLeft", "PageUp"].includes(e.key)) send("prev", v.seq);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, started, send]);

  if (!view) return <main className="tv"><p className="tv-msg">{error ? error.message : "Připravuji plátno…"}</p></main>;

  const url = `${location.origin}/k/${code}`;
  const site = location.host;
  const over = view.phase === "final" && view.shownRanks.includes(1);
  const round = ["question", "lastcall", "marking", "reveal"].includes(view.phase) ? view.round : null;

  return (
    <main className={`tv ph-${view.phase}${idle && started ? " idle" : ""}`}>
      <Stage view={view} />
      <div className="tv-ui">
        {round && (
          <header className="hud">
            <b>{round.tiebreak ? "Rozstřel" : round.title}</b>
            {view.question && !round.tiebreak && <span>{view.phase === "reveal" ? "Odpověď" : "Otázka"} {view.q + 1} z {round.count}</span>}
          </header>
        )}
        {left !== null && !view.held && <Ring left={left} total={total.current} />}

        {view.phase === "lobby" && <Lobby view={view} url={url} site={site} trial={trial} next={next} start={view.auto && key && started && count ? () => send("next", view.seq) : null} />}

        {view.phase === "intro" && view.round && (
          <section className="intro">
            <p className="kolo">{view.roundNo}. kolo z {view.roundCount}</p>
            <h1>{nb(view.round.title)}</h1>
            <p>{nb(view.round.intro)}</p>
          </section>
        )}

        {(view.phase === "question" || view.phase === "reveal") && view.question && <Question q={view.question} playing={playing} view={view} />}

        {view.phase === "lastcall" && (
          <section className="last">
            <h1>Poslední minuta</h1>
            <ol className={view.list.length > 5 ? "two" : ""}>{view.list.map((q) => <li key={q.id}>{q.emoji && <span>{q.emoji} </span>}{nb(q.text)}</li>)}</ol>
          </section>
        )}

        {view.phase === "marking" && (
          <section className="banner-big">
            <h1>Čas vypršel</h1>
            <p>{view.auto ? "Podíváme se, jak jste dopadli." : nb("Moderátor opravuje. Ideální chvíle dolít punč a sáhnout po cukroví.")}</p>
          </section>
        )}
        {round && view.phase !== "marking" && <TeamBar view={view} />}

        {view.phase === "board" && <Board view={view} next={next} url={url} />}
        {view.phase === "final" && <Final view={view} />}
      </div>

      {view.held && <p className="held">Pauza</p>}
      {(view.phase === "board" || view.phase === "final") && <Reactions view={view} />}
      {started && (view.phase === "lobby" || view.isBreak) && (
        <button className="tv-music" aria-pressed={music} onClick={() => { store.set("kviz:hudba", music ? "0" : "1"); setMusic(!music); }}>{music ? "Vypnout koledy" : "Pustit koledy"}</button>
      )}
      {key && view.phase !== "lobby" && (
        <nav className="tv-ctl" aria-label="Ovládání hry" onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>
          {over ? (
            <>
              <a href={`/diplom/${code}`} target="_blank" rel="noreferrer">Diplomy</a>
              {again
                ? <button className="sure" onClick={() => { setAgain(false); send("reset"); }}>Opravdu smazat body a hrát znovu</button>
                : <button onClick={() => setAgain(true)}>Hrát znovu</button>}
              <a href="/">Nový kvíz</a>
            </>
          ) : (
            <>
              {view.auto && next !== null && left === null && !view.isBreak && <span>Dál za {Math.ceil(next)} s</span>}
              {view.auto && <button onClick={() => send(view.held ? "resume" : "hold")}>{view.held ? "Pokračovat" : "Pauza"}</button>}
              {view.isBreak && !view.held && <button onClick={() => send("longer")}>+ 2 minuty</button>}
              <button onClick={() => send("next", view.seq)}>{view.auto ? "Přeskočit" : "Dál"}</button>
            </>
          )}
        </nav>
      )}
      {error && <p className="tv-off" role="status">Bez spojení se serverem, zkouším znovu…</p>}
      {!started && (
        <button
          className="tv-start"
          onClick={() => {
            // na zvuk se nečeká, kdyby ho prohlížeč nepustil, hra běží dál potichu
            unlockAudio().then(sfx.fanfare);
            document.documentElement.requestFullscreen?.().catch(() => {});
            setStarted(true);
          }}
        >
          <span>Spustit plátno</span>
          <small>Zapne zvuk a celou obrazovku</small>
        </button>
      )}
    </main>
  );
}

function Lobby({ view, url, site, trial, next, start }: { trial: boolean; view: ScreenView; url: string; site: string; next: number | null; start: (() => void) | null }) {
  const n = view.teams.length, missing = (view.auto?.expect ?? 0) - n;
  const status = !view.auto
    ? n ? "Až budou všichni připojení, moderátor odstartuje." : "Který tým bude první?"
    : next !== null
      ? view.ready.length === n ? "Všichni připravení!" : `Připraveno ${view.ready.length} z ${n}`
      : missing > 0 ? (n ? `Čekáme ještě na ${missing === 1 ? "1 tým" : missing < 5 ? `${missing} týmy` : `${missing} týmů`}` : `Čekáme na ${teamsWord(view.auto.expect)}`) : "Kvíz potřebuje doplnit otázky";
  return (
    <section className="lobby">
      <div className="qr-card">
        <Qr value={url} label={`QR kód pro připojení do hry ${view.code}`} />
        <p>{site}</p>
        <b>{view.code}</b>
      </div>
      <div className="lobby-main">
        <h1 className="logo">{nb(view.title)}</h1>
        <p className="join-how">{nb(trial ? "Zkouška s roboty. Přidejte se telefonem, nebo začněte hned." : "Naskenujte kód telefonem a založte tým.")}</p>
        <p className="status">{status}{next !== null && <b>Start za {Math.ceil(next)} s</b>}{start && <button className="tv-now" onClick={start}>Začít hned</button>}</p>
        {!!view.noteCount && <p className="status small">Do kola Kdo to napsal? přispělo {view.noteCount} z {view.teams.reduce((s, t) => s + t.members.length, 0)} lidí.</p>}
      </div>
    </section>
  );
}

function Question({ q, playing, view }: { q: PublicQuestion; playing: boolean; view: ScreenView }) {
  const opts = q.type === "bool" ? ["Pravda", "Lež"] : q.options ?? [];
  const r = view.reveal;
  const media = q.emoji || q.image || q.audio;
  const right = r?.results.filter((x) => x.points > 0) ?? [];
  const only = r && right.length === 1 && r.results.length > 2 && q.type !== "closest" ? view.teams.find((t) => t.id === right[0].teamId)?.name : null;
  const none = r && !right.length;
  const picked = (o: string) => r?.results.filter((x) => x.value === (q.type === "bool" ? (o === "Pravda" ? "ano" : "ne") : o)).length ?? 0;
  return (
    <section className={`quest${media ? " has-media" : ""}${opts.length ? " has-opts" : ""}${r ? " open" : ""}`}>
      {q.emoji && <p className="emo">{q.emoji}</p>}
      {q.image && <img src={`/api/media/${q.image}`} alt="" />}
      {q.audio && !r && (
        <div className={`musicbox${playing ? " on" : ""}`} aria-hidden="true">
          {Array.from({ length: 17 }, (_, i) => <i key={i} style={{ animationDelay: `${((i * 7) % 17) * 0.09}s` }} />)}
        </div>
      )}
      <h1 className={q.text.length > (opts.length ? 58 : 90) ? "long" : ""}>{nb(q.text)}</h1>
      {!opts.length && (r
        ? <p className="answer">{r.answer}</p>
        : <p className="how-to">{q.type === "closest" ? `Tipněte si na telefonu číslo${q.unit ? ` (${q.unit})` : ""}. Nejbližší bere nejvíc bodů.` : "Odpověď napište na telefonu."}</p>)}
      {opts.length > 0 && (
        <ul className="tiles">
          {opts.map((o, i) => <li key={o} className={r ? (o === r.answer ? "right" : "dim") : ""}><Letter i={i} /><span>{nb(o)}</span>{r && picked(o) > 0 && <small>{teamsWord(picked(o))}</small>}</li>)}
        </ul>
      )}
      {only && <p className="only">{nb(`Jako jediní to věděli: ${only}!`)}</p>}
      {r && (r.note || none) && <p className="note">{nb(r.note ?? "Tentokrát to nevěděl nikdo.")}</p>}
    </section>
  );
}

/** Spodní lišta: kdo už odpověděl, po odhalení kdo bere body. */
function TeamBar({ view }: { view: ScreenView }) {
  const n = view.teams.length, r = view.reveal;
  const typed = view.question && view.question.type !== "choice" && view.question.type !== "bool";
  const done = view.phase === "question" ? view.answered : view.phase === "lastcall" && view.auto ? view.ready : [];
  return (
    <ul className={`teambar${n > 6 ? " rows" : ""}`} style={{ "--n": n > 6 ? Math.ceil(n / 2) : Math.max(n, 3) } as React.CSSProperties}>
      {view.teams.map((t) => {
        const res = r?.results.find((x) => x.teamId === t.id);
        const good = res ? res.points > 0 : done.includes(t.id);
        return (
          <li key={t.id} className={good ? "good" : res ? "bad" : ""} style={{ "--c": COLORS[t.color % COLORS.length] } as React.CSSProperties}>
            <span><b>{t.name}</b>{res && typed && <small>{res.value || "bez odpovědi"}</small>}</span>
            <strong>{res ? (view.round?.tiebreak ? "" : `+${res.points}`) : good ? "✓" : ""}</strong>
          </li>
        );
      })}
    </ul>
  );
}

const Face = ({ photo, emoji }: { photo: string | null; emoji: string }) => photo ? <img className="face" src={`/api/media/${photo}`} alt="" /> : <span className="face">{emoji}</span>;

/** Potlesk a smích z telefonů vyletí nahoru a zmizí. */
function Reactions({ view }: { view: ScreenView }) {
  const seen = useRef<Map<string, number> | null>(null);
  const [list, setList] = useState<{ id: number; e: string; who: string; x: number }[]>([]);
  const n = useRef(0);
  const key = view.teams.map((t) => t.react.n).join();
  useEffect(() => {
    const before = seen.current;
    seen.current = new Map(view.teams.map((t) => [t.id, t.react.n]));
    if (!before) return;
    const fresh = view.teams.flatMap((t) => Array.from({ length: Math.min(3, t.react.n - (before.get(t.id) ?? t.react.n)) }, () => ({ id: n.current++, e: t.react.e, who: t.name, x: 6 + Math.random() * 84 })));
    if (!fresh.length) return;
    setList((l) => [...l, ...fresh].slice(-24));
    setTimeout(() => setList((l) => l.filter((x) => !fresh.some((f) => f.id === x.id))), 4200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return <div className="reacts" aria-hidden="true">{list.map((r) => <p key={r.id} style={{ left: `${r.x}%` }}>{r.e}<small>{r.who}</small></p>)}</div>;
}

function Board({ view, next, url }: { view: ScreenView; next: number | null; url: string }) {
  const max = Math.max(1, ...view.board.map((b) => b.total));
  const pause = view.isBreak && next !== null;
  const story = boardStory(view.board, view.round?.count ?? 0, view.seq);
  const names = story.teams.map((id) => view.teams.find((t) => t.id === id)?.name).join(", ").replace(/, ([^,]*)$/, " a $1");
  const told = {
    leader: `Do čela jde ${names}!`, tied: `O první místo se perou ${names}.`, away: `${names} vede o ${points(story.by)}.`,
    jump: `Skokan kola: ${names}, nahoru o ${story.by} ${story.by < 5 ? "místa" : "míst"}!`, perfect: `Kolo bez jediné chyby: ${names}!`,
  }[story.kind as string];
  return (
    <section className={`board${pause ? " with-break" : ""}`}>
      <div>
        <h1>{`Pořadí po ${view.roundNo}. kole`}</h1>
        {told && <p className="story">{nb(told)}</p>}
        <ol style={{ "--n": Math.max(view.board.length, 5) } as React.CSSProperties}>
          {view.board.map((b) => {
            const t = view.teams.find((x) => x.id === b.teamId)!;
            return (
              <li key={b.teamId} className={b.rank === 1 && b.total > 0 ? "lead" : ""} style={{ "--c": COLORS[t.color % COLORS.length], "--p": Math.max(0, b.total) / max } as React.CSSProperties}>
                <i>{b.rank}.</i><Face photo={t.photo} emoji={t.emoji} /><b>{t.name}{b.move !== 0 && <em className={b.move > 0 ? "up" : "down"} aria-label={b.move > 0 ? `polepšili si o ${b.move}` : `klesli o ${-b.move}`}>{b.move > 0 ? "▲" : "▼"}{Math.abs(b.move)}</em>}</b><small>{b.gained > 0 && `+${b.gained}`}</small><strong>{b.total}</strong>
              </li>
            );
          })}
        </ol>
      </div>
      {pause && (
        <aside>
          <h2>Přestávka</h2>
          <Ring left={next} total={(view.auto?.pause ?? 5) * 60} size="xl" />
          <p>{nb("Až budete zpátky, klepněte na telefonu na Jsme zpátky.")}</p>
          <div className="late"><Qr value={url} label="QR kód pro opozdilce" /><p>{nb("Přišel někdo později? Ať naskenuje kód.")}</p></div>
        </aside>
      )}
    </section>
  );
}

const Photo = ({ id }: { id?: string | null }) => id ? <img src={`/api/media/${id}`} alt="" /> : null;

function Final({ view }: { view: ScreenView }) {
  const shown = view.shownRanks, done = shown.includes(1);
  if (!shown.length && view.awards.length) {
    return (
      <section className="awards">
        <h1>Ceny večera</h1>
        <ul>{view.awards.map((a) => <li key={a.title}><h2>{a.title}</h2><b className={a.who.length > 40 ? "long" : ""}>{nb(a.who)}</b><p>{nb(a.why)}</p></li>)}</ul>
        <p>A teď vítězové!</p>
      </section>
    );
  }
  if (!shown.length) return <section className="banner-big over"><h1>Vyhlášení vítězů</h1><p>{nb("Zhasněte lustr, nechte svítit jen stromeček.")}</p></section>;
  const rest = view.board.filter((r) => r.rank > 3);
  const last = shown[shown.length - 1];
  const list = view.summaries.filter((x) => x.rank === last);
  return (
    <section className="final">
      <h1>{done ? "Vítězové večera!" : `${RANKS[last]} místo`}</h1>
      {done && rest.length > 0 && <ol>{rest.map((r) => <li key={r.teamId}>{r.rank}. {view.teams.find((t) => t.id === r.teamId)?.name} ({r.total})</li>)}</ol>}
      <ul className="sums">
        {list.map((x) => (
          <li key={x.teamId} style={{ "--c": COLORS[(view.teams.find((t) => t.id === x.teamId)?.color ?? 0) % COLORS.length] } as React.CSSProperties}>
            <Photo id={view.teams.find((t) => t.id === x.teamId)?.photo} />
            <h2>{view.teams.find((t) => t.id === x.teamId)?.name}<b>{points(x.total)}</b></h2>
            {x.best && <p>Nejlíp jim šlo kolo {nb(x.best)} ({x.bestPoints} z {x.bestMax})</p>}
            <p>{nb(`Bodovali v ${x.correct} z ${x.count} otázek${x.solo ? `, z toho ${x.solo}× jako jediní` : ""}`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
