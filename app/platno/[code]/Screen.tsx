"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Path, Ring, Shape } from "@/components/Game";
import { Qr } from "@/components/Qr";
import { Stage } from "@/components/Stage";
import { api, nb, points, store, teamsWord, useGame, useLeft, useWakeLock } from "@/lib/client";
import { playTrack, sfx, stopAudio, unlockAudio } from "@/lib/sound";
import type { PublicQuestion, ScreenView } from "@/lib/types";
import { hush, say } from "@/lib/voice";

const RANKS = ["", "První", "Druhé", "Třetí"];

/** Co má hlasatel v téhle chvíli přečíst. */
function script(v: ScreenView): string {
  const name = (rank: number) => v.board.filter((b) => b.rank === rank).map((b) => v.teams.find((t) => t.id === b.teamId)?.name).join(" a ");
  switch (v.phase) {
    case "intro": return `${v.roundNo}. kolo. ${v.round?.title}. ${v.round?.intro}`;
    case "question": {
      const q = v.question!;
      const opts = q.options?.map((o, i) => `${"ABCDEF"[i]}, ${o}.`).join(" ") ?? "";
      return q.type === "bool" ? `Pravda, nebo lež? ${q.text}` : `${v.round?.tiebreak ? "Rozstřel." : ""} ${q.text} ${opts}`;
    }
    case "lastcall": return "Poslední minuta. Zkontrolujte si odpovědi a odevzdejte list.";
    case "reveal": return v.question?.type === "bool" ? `Je to ${v.reveal?.answer}. ${v.reveal?.note ?? ""}` : `Správně je ${v.reveal?.answer}. ${v.reveal?.note ?? ""}`;
    case "board": return v.isBreak ? `Vede tým ${name(1)}. A teď je přestávka.` : `Po ${v.roundNo}. kole vede tým ${name(1)}.`;
    case "final": {
      const r = v.shownRanks[v.shownRanks.length - 1];
      return r ? `${RANKS[r]} místo. ${name(r)}!` : "Dohráno. Přichází vyhlášení výsledků.";
    }
    default: return "";
  }
}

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
  useWakeLock(started);
  useEffect(() => setKey(store.get(`kviz:klic:${code}`)), [code]);

  const stage = view ? `${view.phase}:${view.round?.id}:${view.q}` : "";
  const voice = !!view?.auto?.voice && started;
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
    if (voice) talking.current = new Promise<void>((r) => setTimeout(r, 700)).then(() => say(script(view)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, voice]);

  const count = view?.teams.length ?? 0, waves = view?.teams.reduce((s, t) => s + t.wave, 0) ?? 0;
  const seen = useRef({ count: 0, waves: 0 });
  useEffect(() => {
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

  if (!view) return <main className="tv"><p className="tv-msg">{error ? error.message : "Připravuji plátno…"}</p></main>;

  const url = `${location.origin}/k/${code}`;
  const nice = url.replace(/^https?:\/\//, "");
  const inRound = ["question", "lastcall", "marking", "reveal"].includes(view.phase) && view.round;

  return (
    <main className={`tv ph-${view.phase}`}>
      <Stage view={view} />
      <div className="tv-ui">
        {inRound && (
          <header className="hud">
            <b className="plaque">{view.round!.tiebreak ? "Rozstřel" : view.round!.title}</b>
            {view.question && !view.round!.tiebreak && (
              <ol className="pips" aria-label={`Otázka ${view.q + 1} z ${view.round!.count}`}>
                {Array.from({ length: view.round!.count }, (_, i) => <li key={i} className={i < view.q ? "past" : i === view.q ? "now" : ""}>{i === view.q ? i + 1 : ""}</li>)}
              </ol>
            )}
          </header>
        )}
        {view.phase !== "lobby" && <p className="tv-code">{nice.split("/")[0]} <b>{view.code}</b></p>}
        {left !== null && !view.held && <Ring left={left} total={total.current} />}

        {view.phase === "lobby" && <Lobby view={view} url={url} nice={nice} next={next} start={view.auto && key && started && count ? () => send("next", view.seq) : null} />}

        {view.phase === "intro" && view.round && (
          <section className="intro">
            <div className="panel">
              <p className="kolo">{view.roundNo}. kolo</p>
              <h1>{nb(view.round.title)}</h1>
              <p>{nb(view.round.intro)}</p>
            </div>
            <Path path={view.path} at={view.roundNo - 1} done={false} />
            <p className="hint-bar"><b>×2</b> {view.jokers.length ? `Žolíka vsází ${view.teams.filter((t) => view.jokers.includes(t.id)).map((t) => t.name).join(", ")}.` : "Věříte si? Vsaďte na telefonu žolíka a máte z tohohle kola dvojnásobek bodů."}</p>
          </section>
        )}

        {(view.phase === "question" || view.phase === "reveal") && view.question && <Question q={view.question} playing={playing} view={view} />}

        {view.phase === "lastcall" && (
          <section className="last panel">
            <h1>Poslední minuta</h1>
            <ol className={view.list.length > 5 ? "two" : ""}>{view.list.map((q) => <li key={q.id}>{q.emoji && <span>{q.emoji} </span>}{nb(q.text)}</li>)}</ol>
          </section>
        )}

        {view.phase === "marking" && (
          <section className="banner-big">
            <h1>Listy jsou odevzdané</h1>
            <p>{view.auto ? "Počítáme body." : nb("Moderátor opravuje. Ideální chvíle dolít punč a sáhnout po cukroví.")}</p>
          </section>
        )}

        {view.phase === "board" && (
          <section className="standings panel">
            <h1>{view.isBreak ? "Přestávka" : `Po ${view.roundNo}. kole`}</h1>
            <ol className={view.board.length > 8 ? "many" : ""}>
              {view.board.map((b) => {
                const t = view.teams.find((x) => x.id === b.teamId)!;
                return <li key={b.teamId}><i>{b.rank}.</i><span>{t.emoji}</span><b>{t.name}</b><strong>{b.total}</strong>{b.gained > 0 && <small>+{b.gained}{b.joker ? " ×2" : ""}</small>}</li>;
              })}
            </ol>
          </section>
        )}
        {view.phase === "board" && view.isBreak && next !== null && (
          <div className="break">
            <Ring left={next} total={(view.auto?.pause ?? 5) * 60} size="xl" />
            <p>{nb("Až bude každý tým zpátky, klepněte na telefonu na Jsme zpátky.")}</p>
          </div>
        )}

        {view.phase === "final" && <Final view={view} />}
      </div>

      {view.held && <p className="held">Pauza</p>}
      {view.auto && view.phase !== "lobby" && !view.isBreak && next !== null && left === null && <p className="next-in">Pokračujeme za {Math.ceil(next)} s</p>}
      {view.auto && key && view.phase !== "lobby" && (
        <nav className="tv-ctl" aria-label="Ovládání hry">
          <button onClick={() => send(view.held ? "resume" : "hold")}>{view.held ? "Pokračovat" : "Pauza"}</button>
          <button onClick={() => send("next", view.seq)}>Přeskočit</button>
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

function Lobby({ view, url, nice, next, start }: { view: ScreenView; url: string; nice: string; next: number | null; start: (() => void) | null }) {
  const n = view.teams.length, missing = (view.auto?.expect ?? 0) - n;
  const status = !view.auto
    ? n ? "Až budou všichni na palubě, moderátor odstartuje." : "Kdo vypluje první?"
    : next !== null
      ? view.ready.length === n ? "Všichni připravení!" : `Připraveno ${view.ready.length} z ${n}`
      : missing > 0 ? (n ? `Čekáme ještě na ${missing === 1 ? "1 tým" : missing < 5 ? `${missing} týmy` : `${missing} týmů`}` : `Čekáme na ${teamsWord(view.auto.expect)}`) : "Kvíz potřebuje doplnit otázky";
  return (
    <section className="lobby">
      <div className="qr-card panel">
        <Qr value={url} label={`QR kód pro připojení do hry ${view.code}`} />
        <p>{nice.split("/")[0]}</p>
        <b>{view.code}</b>
      </div>
      <div className="lobby-main">
        <h1 className="logo">{view.title}</h1>
        <ol className="how">
          <li><i>1</i>Naskenujte kód</li>
          <li><i>2</i>Založte tým</li>
          <li><i>3</i>Rozhoupejte loďku</li>
        </ol>
        <p className="status">{status}{next !== null && <b>Start za {Math.ceil(next)} s</b>}{start && <button className="tv-now" onClick={start}>Začít hned</button>}</p>
      </div>
    </section>
  );
}

function Question({ q, playing, view }: { q: PublicQuestion; playing: boolean; view: ScreenView }) {
  const opts = q.type === "bool" ? ["Pravda", "Lež"] : q.options ?? [];
  const r = view.reveal;
  const media = q.emoji || q.image || q.audio;
  const none = r && r.results.every((x) => !x.points);
  return (
    <section className={`quest${media ? " has-media" : ""}${opts.length ? " has-opts" : ""}`}>
      <div className={`panel${q.image ? " with-img" : ""}`}>
        {q.emoji && <p className="emo">{q.emoji}</p>}
        {q.image && <img src={`/api/media/${q.image}`} alt="" />}
        {q.audio && (
          <div className={`musicbox${playing ? " on" : ""}`} aria-hidden="true">
            {Array.from({ length: 17 }, (_, i) => <i key={i} style={{ animationDelay: `${((i * 7) % 17) * 0.09}s` }} />)}
          </div>
        )}
        <h1 className={q.text.length > 90 ? "long" : ""}>{nb(q.text)}</h1>
        {r && !opts.length && <p className="answer">{r.answer}</p>}
        {r && (r.note || none) && <p className="note">{nb(r.note ?? "Tentokrát to nevěděl nikdo.")}</p>}
      </div>
      {opts.length > 0 && (
        <ul className={`tiles ${q.type}`}>
          {opts.map((o, i) => <li key={o} className={`tile t${q.type === "bool" ? (i ? 0 : 3) : i}${r ? (o === r.answer ? " right" : " dim") : ""}`}><Shape i={q.type === "bool" ? (i ? 4 : 5) : i} /><span>{o}</span></li>)}
        </ul>
      )}
    </section>
  );
}

function Final({ view }: { view: ScreenView }) {
  const shown = view.shownRanks, done = shown.includes(1);
  if (!shown.length) return <section className="banner-big"><h1>Vyhlášení vítězů</h1><p>{nb("Zhasněte lustr, nechte svítit jen stromeček.")}</p></section>;
  const rest = view.board.filter((r) => r.rank > 3);
  const last = shown[shown.length - 1];
  return (
    <section className="final">
      <h1>{done ? "Vítězové večera!" : `${RANKS[last]} místo`}</h1>
      <p>{points(view.board.find((b) => b.rank === last)?.total ?? 0)}</p>
      {done && rest.length > 0 && <ol>{rest.map((r) => <li key={r.teamId}>{r.rank}. {view.teams.find((t) => t.id === r.teamId)?.name} ({r.total})</li>)}</ol>}
    </section>
  );
}
