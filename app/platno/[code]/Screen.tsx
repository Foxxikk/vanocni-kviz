"use client";
import { useEffect, useRef, useState } from "react";
import { Boat, CandleTimer } from "@/components/Boat";
import { Qr } from "@/components/Qr";
import { nb, points, useGame, useLeft, useWakeLock } from "@/lib/client";
import { playTrack, sfx, stopAudio, unlockAudio } from "@/lib/sound";
import { COLORS } from "@/lib/teams";
import type { BoardRow, PublicQuestion, ScreenView, TeamCard } from "@/lib/types";

export default function Screen({ code }: { code: string }) {
  const { view, error, offset } = useGame<ScreenView>(code, { role: "screen", every: 850 });
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const timing = view?.phase === "question" || view?.phase === "lastcall";
  const left = useLeft(timing ? view?.deadline : null, offset);
  const total = useRef(60);
  const lastTick = useRef(-1);
  const played = useRef<string>("");
  useWakeLock(started);

  const stage = view ? `${view.phase}:${view.round?.id}:${view.q}` : "";
  useEffect(() => {
    if (!view) return;
    stopAudio();
    setPlaying(false);
    if (view.deadline) total.current = Math.max(1, Math.round((view.deadline - Date.now() - offset.current) / 1000));
    if (view.phase === "question") sfx.chime();
    if (view.phase === "lastcall" || view.phase === "intro") sfx.gong();
    if (view.phase === "reveal") sfx.reveal();
    if (view.phase === "board") sfx.reveal();
    if (view.phase === "final" && view.q > 0) (view.shownRanks.includes(1) ? sfx.fanfare : sfx.reveal)();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  useEffect(() => {
    if (left !== null && left > total.current) total.current = left;
    const s = left === null ? -1 : Math.ceil(left);
    if (s !== lastTick.current && s > 0 && s <= 5 && !playing) sfx.tick();
    if (s === 0 && lastTick.current > 0) sfx.gong();
    lastTick.current = s;
  }, [left, playing]);

  const audio = view?.question?.audio;
  const playKey = view && view.play > 0 && audio ? `${stage}:${view.play}` : "";
  useEffect(() => {
    if (!playKey || !audio || played.current === playKey) return;
    played.current = playKey;
    let t: ReturnType<typeof setTimeout>;
    playTrack(audio).then((len) => {
      if (!len) return;
      setPlaying(true);
      t = setTimeout(() => setPlaying(false), len * 1000);
    }).catch(() => setPlaying(false));
    return () => clearTimeout(t);
  }, [playKey, audio]);

  if (!view) return <main className="tv water"><p className="tv-msg">{error ? error.message : "Připravuji plátno…"}</p></main>;

  const url = `${location.origin}/k/${code}`;
  const nice = url.replace(/^https?:\/\//, "");

  return (
    <main className={`tv water ph-${view.phase}`}>
      {view.phase === "lobby" && <Lobby view={view} url={url} nice={nice} />}

      {view.phase === "intro" && view.round && (
        <section className="tv-intro">
          <p className="tv-kolo">{view.roundNo}. kolo z {view.roundCount}</p>
          <h1>{nb(view.round.title)}</h1>
          <p>{nb(view.round.intro)}</p>
          <div className="tv-jokers">
            {view.jokers.length > 0
              ? <>Žolíka vsází: {view.teams.filter((t) => view.jokers.includes(t.id)).map((t) => <span key={t.id} style={{ background: COLORS[t.color] }}>{t.emoji} {t.name}</span>)}</>
              : "Kdo si věří, ať teď na telefonu vsadí žolíka. Zdvojnásobí body z celého kola."}
          </div>
        </section>
      )}

      {(view.phase === "question" || view.phase === "reveal") && view.question && view.round && (
        <section className="tv-q">
          <header>
            <b>{view.round.title}</b>
            <span>{view.round.tiebreak ? "Jediná otázka" : `Otázka ${view.q + 1} z ${view.round.count}`}</span>
            {view.phase === "question" && left !== null && <CandleTimer left={left} total={total.current} />}
          </header>
          <QuestionBody q={view.question} playing={playing} answer={view.reveal?.answer} />
          {view.reveal ? <RevealBar view={view} /> : <Harbor teams={view.teams} lit={view.answered} />}
        </section>
      )}

      {view.phase === "lastcall" && (
        <section className="tv-last">
          <header>
            <h1>Poslední minuta</h1>
            {left !== null && <CandleTimer left={left} total={total.current} />}
          </header>
          <ol className={view.list.length > 6 ? "two" : ""}>
            {view.list.map((q) => <li key={q.id}>{q.emoji && <span>{q.emoji} </span>}{nb(q.text)}</li>)}
          </ol>
        </section>
      )}

      {view.phase === "marking" && (
        <section className="tv-intro">
          <h1>Odevzdáno</h1>
          <p>{nb("Moderátor opravuje. Ideální chvíle dolít punč a sáhnout po cukroví.")}</p>
        </section>
      )}

      {view.phase === "board" && <Regatta rows={view.board} teams={view.teams} title={`Pořadí po ${view.roundNo}. kole`} />}
      {view.phase === "final" && <Final view={view} />}

      {view.phase !== "lobby" && <p className="tv-foot">{nice}</p>}
      {error && <p className="tv-off" role="status">Bez spojení se serverem, zkouším znovu…</p>}
      {!started && (
        <button
          className="tv-start"
          onClick={async () => {
            await unlockAudio();
            sfx.chime();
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

function Lobby({ view, url, nice }: { view: ScreenView; url: string; nice: string }) {
  return (
    <section className="tv-lobby">
      <div className="tv-qr">
        <Qr value={url} label={`QR kód pro připojení do hry ${view.code}`} />
        <p>{nice}</p>
      </div>
      <div className="tv-title">
        <h1>{view.title}</h1>
        <p>{nb("Vezměte telefon, naskenujte kód a spusťte svou loďku. K jednomu týmu se může připojit celý stůl.")}</p>
      </div>
      <div className={`tv-fleet${view.teams.length > 8 ? " many" : view.teams.length > 6 ? " some" : ""}`}>
        {view.teams.length === 0 && <p className="tv-empty">Hladina je zatím prázdná. Kdo vypluje první?</p>}
        {view.teams.map((t, i) => (
          <div key={t.id} className="ship" style={{ animationDelay: `${-i * 0.9}s` }}>
            <Boat color={t.color} />
            <b>{t.emoji} {t.name}</b>
            <small>{t.members.join(", ")}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

function QuestionBody({ q, playing, answer }: { q: PublicQuestion; playing: boolean; answer?: string }) {
  const opts = q.type === "bool" ? ["Pravda", "Lež"] : q.options ?? [];
  const media = q.emoji || q.image || q.audio;
  const long = q.text.length > 95;
  return (
    <div className={`tv-body${media ? " has-media" : ""}${long ? " long" : ""}`}>
      {q.emoji && <p className="tv-emoji">{q.emoji}</p>}
      {q.image && <img src={`/api/media/${q.image}`} alt="" />}
      {q.audio && (
        <div className={`musicbox${playing ? " on" : ""}`} aria-hidden="true">
          {Array.from({ length: 15 }, (_, i) => <i key={i} style={{ height: `${100 - i * 4.500}%`, animationDelay: `${(i * 7) % 15 * 0.09}s` }} />)}
        </div>
      )}
      <h1>{nb(q.text)}</h1>
      {opts.length > 0 ? (
        <ul className={`tv-opts ${q.type}`}>
          {opts.map((o, i) => <li key={o} className={answer ? (o === answer ? "right" : "dim") : ""}>{q.type === "choice" && <i>{"ABCDEF"[i]}</i>}{o}</li>)}
        </ul>
      ) : answer && <p className="tv-answer">{answer}</p>}
    </div>
  );
}

function Harbor({ teams, lit }: { teams: TeamCard[]; lit: string[] }) {
  return (
    <footer className={`harbor${teams.length > 8 ? " many" : ""}`}>
      {teams.map((t) => (
        <div key={t.id}><Boat color={t.color} lit={lit.includes(t.id)} /><b>{t.name}</b></div>
      ))}
    </footer>
  );
}

function RevealBar({ view }: { view: ScreenView }) {
  const r = view.reveal!;
  const closest = view.question?.type === "closest";
  const rows = closest ? [...r.results].sort((a, b) => b.points - a.points) : r.results;
  const good = r.results.filter((x) => x.points > 0).length;
  return (
    <footer className="reveal">
      <p>{r.note ? nb(r.note) : (closest ? "" : good === 0 ? "Tentokrát to nevěděl nikdo." : good === r.results.length ? "Všichni správně!" : "")}</p>
      <div className={`harbor${rows.length > 8 ? " many" : ""}`}>
        {rows.map((x) => {
          const t = view.teams.find((y) => y.id === x.teamId)!;
          return (
            <div key={t.id}>
              <Boat color={t.color} lit={x.points > 0} />
              <b>{t.name}</b>
              {view.question?.type !== "choice" && view.question?.type !== "bool" && <small>{x.value || "bez odpovědi"}</small>}
              {closest && x.points > 0 && !view.round?.tiebreak && <em>+{x.points}</em>}
            </div>
          );
        })}
      </div>
    </footer>
  );
}

function Regatta({ rows, teams, title }: { rows: BoardRow[]; teams: TeamCard[]; title: string }) {
  // loďky nejdřív stojí na bodech před kolem, pak doplují na nové
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMoved(true), 900);
    return () => clearTimeout(t);
  }, []);
  const max = Math.max(1, ...rows.map((r) => r.total));
  const order = [...rows].sort((a, b) => b.before - a.before);
  return (
    <section className="regatta" style={{ "--n": Math.max(5, rows.length) } as React.CSSProperties}>
      <h1>{title}</h1>
      <div className="lanes">
        {rows.map((r) => {
          const t = teams.find((x) => x.id === r.teamId);
          if (!t) return null;
          const lane = moved ? rows.indexOf(r) : order.indexOf(r);
          return (
            <div key={r.teamId} className="lane" style={{ top: `${(lane / Math.max(5, rows.length)) * 100}%` }}>
              <span className="lane-rank">{moved ? `${r.rank}.` : ""}</span>
              <b className="lane-name">{t.emoji} {t.name}</b>
              <div className="lane-water">
                <div className="lane-boat" style={{ left: `${(Math.max(0, moved ? r.total : r.before) / max) * 100}%` }}><Boat color={t.color} /></div>
              </div>
              <span className="lane-pts">{moved ? r.total : r.before}{moved && r.gained > 0 && <small>+{r.gained}{r.joker ? " žolík" : ""}</small>}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Final({ view }: { view: ScreenView }) {
  const shown = view.shownRanks;
  const done = shown.includes(1);
  if (!shown.length) {
    return (
      <section className="tv-intro">
        <h1>Vyhlášení výsledků</h1>
        <p>Zhasněte lustr, nechte svítit jen stromeček. Jdeme na to.</p>
      </section>
    );
  }
  const places = [...shown].sort((a, b) => a - b);
  const rest = view.board.filter((r) => r.rank > 3);
  return (
    <section className={`final${done ? " done" : ""}`}>
      {done && <Sparks />}
      <h1>{done ? "Vítězům patří hvězda" : shown[shown.length - 1] === 3 ? "Třetí místo" : "Druhé místo"}</h1>
      <div className="podium">
        {places.map((rank) => (
          <div key={rank} className={`place p${rank}`}>
            {view.board.filter((r) => r.rank === rank).map((r) => {
              const t = view.teams.find((x) => x.id === r.teamId)!;
              return (
                <div key={r.teamId} className="ship">
                  <Boat color={t.color} star={rank === 1} />
                  <b>{t.emoji} {t.name}</b>
                  <small>{t.members.join(", ")}</small>
                </div>
              );
            })}
            <p>{rank}. místo, {points(view.board.find((r) => r.rank === rank)!.total)}</p>
          </div>
        ))}
      </div>
      {done && rest.length > 0 && (
        <ol className="final-rest">
          {rest.map((r) => <li key={r.teamId}>{r.rank}. {view.teams.find((t) => t.id === r.teamId)?.name} ({r.total})</li>)}
        </ol>
      )}
    </section>
  );
}

function Sparks() {
  return <div className="sparks" aria-hidden="true">{Array.from({ length: 46 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${((i * 13) % 40) / 10}s`, background: COLORS[i % COLORS.length] }} />)}</div>;
}
