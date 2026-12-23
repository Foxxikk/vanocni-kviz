"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoatPic, Letter, Ring } from "@/components/Game";
import { Qr } from "@/components/Qr";
import { api, ApiError, nb, points, store, useGame, useLeft, useWakeLock } from "@/lib/client";
import { PROMPTS } from "@/lib/notes";
import { resultCard, square } from "@/lib/photo";
import { COLORS, EMOJI, NAME_IDEAS, REACTIONS } from "@/lib/teams";
import type { ScreenView, Summary, TeamView } from "@/lib/types";

interface Me {
  secret: string;
  member: string;
}
interface TextSize {
  big: boolean;
  set: (on: boolean) => void;
}
/** Pro babičky a dědečky bez brýlí. */
const SizeSwitch = ({ text }: { text: TextSize }) => <button type="button" className="link" onClick={() => text.set(!text.big)}>{text.big ? "Menší písmo" : "Větší písmo"}</button>;

const buzz = (ms: number | number[]) => navigator.vibrate?.(ms);

export default function Phone({ code }: { code: string }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [invite, setInvite] = useState<string | null>(null);
  const key = `kviz:tym:${code}`;
  const [big, setBig] = useState(false);
  useEffect(() => setBig(store.get("kviz:pismo") === "1"), []);
  const text: TextSize = { big, set: (on) => { store.set("kviz:pismo", on ? "1" : null); setBig(on); } };

  useEffect(() => {
    const t = new URLSearchParams(location.hash.slice(1)).get("t");
    if (t) history.replaceState(null, "", location.pathname);
    let saved: Me | null = null;
    try {
      saved = JSON.parse(store.get(key) ?? "null");
    } catch {
      /* poškozený záznam: hráč se připojí znovu */
    }
    setInvite(t && t !== saved?.secret ? t : null);
    setMe(t && t !== saved?.secret ? null : saved);
  }, [key]);

  const save = useCallback((m: Me | null) => {
    store.set(key, m && JSON.stringify(m));
    if (m) store.set("kviz:jmeno", m.member);
    setInvite(null);
    setMe(m);
  }, [key]);

  return (
    <div className={`phone-bg${big ? " large" : ""}`}>
      {me === undefined ? <main className="phone" /> : me ? <Play code={code} me={me} leave={() => save(null)} text={text} /> : <Join code={code} invite={invite} done={save} text={text} />}
    </div>
  );
}

/** Připojení po krocích: na každé obrazovce jediná otázka a jediné velké tlačítko. */
function Join({ code, invite, done, text }: { code: string; invite: string | null; done: (m: Me) => void; text: TextSize }) {
  const { view, error } = useGame<ScreenView>(code, { role: "screen", every: 2500 });
  const [step, setStep] = useState<"name" | "choose" | "pick" | "build">("name");
  const [member, setMember] = useState("");
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState(EMOJI[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const idea = useRef(0);
  useEffect(() => {
    setMember(store.get("kviz:jmeno") ?? "");
    idea.current = Math.floor(Math.random() * NAME_IDEAS.length);
  }, []);
  // znak, který už jiný tým má, se nabízí až naposled
  const taken = new Set(view?.teams.map((t) => t.emoji));
  const takenKey = [...taken].join("");
  useEffect(() => {
    if (step === "build") return;
    const free = EMOJI.filter((e) => !takenKey.includes(e));
    if (free.length) setEmoji(free[Math.floor(Math.random() * free.length)]);
  }, [takenKey, step]);

  if (!view) {
    return (
      <main className="phone middle">
        <div className="card">
          {error?.status === 404 ? (
            <>
              <h1>Kód {code} nikam nevede</h1>
              <p>Naskenujte QR kód z televize ještě jednou, nebo kód opište ručně.</p>
              <a className="big-btn" href="/">Zadat kód</a>
            </>
          ) : <p>{error ? error.message : "Načítám kvíz…"}</p>}
        </div>
      </main>
    );
  }

  async function join(body: Record<string, unknown>) {
    setErr("");
    setBusy(true);
    try {
      const r = await api<{ secret: string }>(`/api/games/${code}/join`, { json: { member, ...body } });
      buzz(40);
      done({ secret: r.secret, member: member.trim() });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }
  const free = Array.from({ length: COLORS.length }, (_, i) => i).find((i) => !view.teams.some((t) => t.color === i)) ?? 0;

  return (
    <main className="phone join">
      <h1 className="logo">{nb(view.title)}</h1>
      {step === "name" && (
        <form className="card" onSubmit={(e) => {
          e.preventDefault();
          if (!member.trim()) return setErr("Napište svoje jméno, ať vás ostatní poznají.");
          setErr("");
          if (invite) join({ secret: invite });
          else setStep(view.teams.length ? "choose" : "build");
        }}>
          <label htmlFor="me">Jak ti říkají?</label>
          <input id="me" value={member} onChange={(e) => setMember(e.target.value)} maxLength={20} placeholder="Třeba Babička" autoComplete="given-name" />
          {err && <p className="err" role="alert">{err}</p>}
          <button className="big-btn" disabled={busy}>{invite ? "Nastoupit do týmu" : "Dál"}</button>
          <SizeSwitch text={text} />
        </form>
      )}
      {step === "choose" && (
        <div className="card">
          <h2>Ahoj, {member.trim()}!</h2>
          <button className="big-btn" onClick={() => setStep("build")}>Založit nový tým</button>
          <button className="big-btn blue" onClick={() => setStep("pick")}>Přidat se k týmu</button>
          <p className="hint">Nový tým zakládá jen jeden od stolu. Ostatní se k němu přidají.</p>
        </div>
      )}
      {step === "pick" && (
        <div className="card">
          <h2>Ke komu patříš?</h2>
          <div className="team-pick">
            {view.teams.map((t) => (
              <button key={t.id} disabled={busy} onClick={() => join({ teamId: t.id })} style={{ "--c": COLORS[t.color] } as React.CSSProperties}>
                <BoatPic color={t.color} emoji={t.emoji} />
                <b>{t.name}</b>
                <small>{t.members.join(", ")}</small>
              </button>
            ))}
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="link" onClick={() => setStep("choose")}>Zpět</button>
        </div>
      )}
      {step === "build" && (
        <form className="card build" onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setErr("Loďka potřebuje jméno. Kostka vám nějaké vymyslí.");
          join({ name, emoji });
        }}>
          <BoatPic color={free} emoji={emoji} className="hero" />
          <label htmlFor="team">Jméno loďky</label>
          <div className="with-dice">
            <input id="team" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder={NAME_IDEAS[idea.current]} autoComplete="off" />
            <button type="button" className="dice" aria-label="Vymyslet jméno za nás" onClick={() => { setErr(""); setName(NAME_IDEAS[idea.current++ % NAME_IDEAS.length]); }}>🎲</button>
          </div>
          <fieldset>
            <legend>Vlajka</legend>
            <div className="emoji-grid">
              {[...EMOJI].sort((a, b) => Number(taken.has(a)) - Number(taken.has(b))).map((x) => <button type="button" key={x} aria-pressed={x === emoji} aria-label={`Vlajka ${x}`} onClick={() => setEmoji(x)}>{x}</button>)}
            </div>
          </fieldset>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="big-btn" disabled={busy}>{busy ? "Spouštím loďku…" : "Vyplout"}</button>
          {view.teams.length > 0 && <button type="button" className="link" onClick={() => setStep("choose")}>Zpět</button>}
        </form>
      )}
    </main>
  );
}

function Play({ code, me, leave, text }: { code: string; me: Me; leave: () => void; text: TextSize }) {
  const headers = useMemo(() => ({ "x-team": me.secret }), [me.secret]);
  const { view, error, refresh, offset } = useGame<TeamView>(code, { role: "team", headers, every: 1300 });
  /** rozepsané odpovědi přesně tak, jak je hráč píše; server si je ukládá bez mezer na konci */
  const [drafts, setDrafts] = useState<Record<string, { text: string; saved: boolean }>>({});
  const [idx, setIdx] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState<"" | "busy" | "retry">("");
  /** otázky, které hráč po odeslání znovu otevřel */
  const [editing, setEditing] = useState<string | null>(null);
  const queue = useRef(new Map<string, { value: string; sent: boolean }>());
  const working = useRef(false);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const total = useRef(60);
  useWakeLock(true);

  const flush = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    while (queue.current.size) {
      const [qid, item] = queue.current.entries().next().value!;
      setSaving("busy");
      try {
        await api(`/api/games/${code}/answer`, { json: { qid, ...item, by: me.member }, headers });
        setMsg("");
      } catch (e) {
        const st = (e as ApiError).status;
        if (st === 0 || st >= 500) {
          setSaving("retry");
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        setMsg((e as Error).message);
      }
      if (queue.current.get(qid) === item) queue.current.delete(qid);
      else continue;
      // jiná instance serveru může ještě čtvrt vteřiny vracet starou verzi
      await new Promise((r) => setTimeout(r, 300));
      await refresh();
      if (!queue.current.has(qid)) setDrafts((d) => (d[qid] ? { ...d, [qid]: { ...d[qid], saved: true } } : d));
    }
    setSaving("");
    working.current = false;
  }, [code, headers, me.member, refresh]);

  const answer = (qid: string, value: string, sent: boolean) => {
    setDrafts((d) => ({ ...d, [qid]: { text: value, saved: false } }));
    queue.current.set(qid, { value, sent });
    clearTimeout(typing.current);
    if (sent) {
      buzz(30);
      setEditing(null);
      flush();
    } else typing.current = setTimeout(flush, 450);
  };

  // nová otázka nebo odhalení přepne telefon na to, co je na plátně
  const stage = view ? `${view.phase}:${view.round?.id}:${view.q}` : "";
  useEffect(() => {
    if (!view) return;
    setEditing(null);
    if (view.deadline) total.current = Math.max(1, (view.deadline - Date.now() - offset.current) / 1000);
    if (view.phase === "question" || view.phase === "reveal") setIdx(view.q);
    if (view.phase === "question") buzz(60);
    if (view.phase === "reveal") buzz(view.questions[view.q]?.result?.points ? [60, 60, 120] : 30);
    if (view.phase === "lastcall") {
      const empty = view.questions.findIndex((q) => !q.value);
      setIdx(empty < 0 ? 0 : empty);
    }
    if (view.phase === "intro") setMsg("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const left = useLeft(view?.phase === "lastcall" || view?.phase === "question" ? view.deadline : null, offset);
  const next = useLeft(view?.nextAt, offset);
  if (left !== null && left > total.current) total.current = left;

  const ready = async () => {
    buzz(40);
    await flush();
    await api(`/api/games/${code}/ready`, { json: { seq: view?.seq }, headers }).catch((e) => setMsg(e.message));
    await new Promise((r) => setTimeout(r, 300));
    await refresh();
  };

  if (error?.status === 401) {
    return (
      <main className="phone middle">
        <div className="card">
          <h1>Váš tým ve hře není</h1>
          <p>Někdo ho odebral, nebo začal nový kvíz.</p>
          <button className="big-btn" onClick={leave}>Připojit se znovu</button>
        </div>
      </main>
    );
  }
  if (!view) return <main className="phone middle"><div className="card"><p>{error ? error.message : "Načítám kvíz…"}</p></div></main>;

  const q = view.questions[Math.min(idx, view.questions.length - 1)];
  const mine = view.board.find((b) => b.teamId === view.me.id);
  const closing = view.phase === "lastcall" && left !== null && left <= 0;
  const editable = view.open && !closing;
  const val = (x: { id: string; value: string }) => {
    const d = drafts[x.id];
    // uložený koncept platí, jen dokud odpověď nezměnil někdo jiný z týmu
    return d && (!d.saved || d.text.replace(/\s+/g, " ").trim() === x.value.replace(/\s+/g, " ").trim()) ? d.text : x.value;
  };
  const showQs = ["question", "lastcall", "marking", "reveal"].includes(view.phase) && q;
  const gained = view.questions.reduce((s, x) => s + (x.result?.points ?? 0), 0);
  const isReady = view.ready.includes(view.me.id);
  const waiting = view.teams.length - view.ready.length;
  const readyBtn = (label: string, done: string) => isReady
    ? <p className="done-bar">{done} {waiting > 0 && <small>{waiting === 1 ? "Čeká se na 1 tým." : waiting < 5 ? `Čeká se na ${waiting} týmy.` : `Čeká se na ${waiting} týmů.`}</small>}</p>
    : <button className="big-btn" onClick={ready}>{label}</button>;

  return (
    <main className="phone" style={{ "--c": COLORS[view.me.color] } as React.CSSProperties}>
      <header className="ph-head">
        <button onClick={() => setSheet(true)} aria-label="Zobrazit tým a přizvat další">
          <BoatPic color={view.me.color} emoji={view.me.emoji} />
          <span><b>{view.me.name}</b><small>{view.me.members.length > 1 ? `Posádka ${view.me.members.length}, přizvat další` : "Přizvat další"}</small></span>
        </button>
        {left !== null && !view.held ? <Ring left={left} total={total.current} /> : view.phase !== "lobby" && view.phase !== "final" && <p className="ph-total">{view.me.total}<small>{points(view.me.total).split(" ")[1]}</small></p>}
      </header>

      {error && <p className="note-bar" role="status">Bez spojení. Odpovědi se odešlou, jakmile se vrátí.</p>}
      {view.held && <p className="note-bar" role="status">Hra má pauzu.</p>}

      {view.phase === "lobby" && (
        <section className="card center">
          <TapBoat view={view} code={code} headers={headers} />
          <p className="crew">{view.me.members.join(", ")}</p>
          <PhotoPick code={code} headers={headers} photo={view.me.photo} refresh={refresh} />
          {view.noted && <NoteCard code={code} headers={headers} member={me.member} done={view.noted.includes(me.member)} />}
          <TeamQr code={code} secret={me.secret} />
          <p className="hint">Tenhle kód ukažte ostatním u stolu, ať nastoupí k vám na palubu.</p>
          {view.auto ? readyBtn("Jsme všichni, můžeme začít", "Připraveno!") : <p className="wait">Čekáme na start.</p>}
          {view.auto && next !== null && <p className="wait">Začínáme za {Math.ceil(next)} s</p>}
        </section>
      )}

      {view.phase === "intro" && view.round && (
        <section className="card center">
          <p className="kicker">{view.roundNo}. kolo z {view.roundCount}</p>
          <h1>{nb(view.round.title)}</h1>
          <p>{nb(view.round.intro)}</p>
          {view.auto && readyBtn("Jdeme na to", "Připraveno!")}
        </section>
      )}

      {showQs && (
        <>
          {view.questions.length > 1 && (
            <nav className="chips" aria-label="Otázky v kole">
              {view.questions.map((x, i) => (
                <button key={x.id} aria-current={i === idx} className={x.result ? (x.result.points ? "ok" : "no") : val(x) ? "filled" : ""} onClick={() => setIdx(i)} aria-label={`Otázka ${i + 1}${val(x) ? ", vyplněná" : ", prázdná"}`}>{i + 1}</button>
              ))}
            </nav>
          )}
          {view.phase === "lastcall" && editable && <p className="note-bar">Poslední minuta! Prázdné otázky mají čárkovaný okraj.</p>}
          {(closing || view.phase === "marking") && <p className="note-bar">Čas vypršel. Teď se počítají body.</p>}
          {view.phase === "reveal" && q.result && idx === view.q && (
            <div className={`result ${q.result.points ? "ok" : "no"}`} role="status">
              <b>{q.result.points ? "Správně!" : val(q) ? "Vedle" : "Bez odpovědi"}</b>
              {q.result.points ? <span>+{q.result.points}</span> : null}
              {q.result.points > 0 && <Burst />}
            </div>
          )}
          <Answer key={q.id} q={q} view={view} value={val(q)} editable={editable} editing={editing === q.id} setEditing={(on) => setEditing(on ? q.id : null)} answer={answer} saving={saving} msg={msg} />
          {view.phase === "lastcall" && editable && view.auto && <div className="stick">{readyBtn("Hotovo, můžeme dál", "Hotovo!")}</div>}
          {view.phase === "reveal" && <p className="sum">V tomhle kole {points(gained)}</p>}
        </>
      )}

      {view.phase === "board" && mine && (
        <section className="card center">
          <p className="kicker">{view.isBreak ? "Přestávka" : "Průběžné pořadí"}</p>
          <h1 className="place">{mine.rank}. místo</h1>
          <p>{points(mine.total)}, z toho {mine.gained} za poslední kolo.</p>
          {view.isBreak && readyBtn("Jsme zpátky", "Jste zpátky!")}
          {view.isBreak && next !== null && <p className="wait">Pokračujeme za {next > 90 ? `${Math.ceil(next / 60)} min` : `${Math.ceil(next)} s`}</p>}
          <Reactions code={code} headers={headers} />
          <ol className="mini-board">
            {view.board.map((b) => {
              const t = view.teams.find((x) => x.id === b.teamId);
              return <li key={b.teamId} className={b.teamId === view.me.id ? "me" : ""}><span>{b.rank}.</span><b>{t?.emoji} {t?.name}</b><span>{b.total}</span></li>;
            })}
          </ol>
        </section>
      )}

      {view.phase === "final" && (
        <section className="card center">
          {view.finalShown && mine ? (
            <>
              <BoatPic color={view.me.color} emoji={view.me.emoji} className={`hero${mine.rank === 1 ? " win" : ""}`} />
              <h1 className="place">{mine.rank === 1 ? "Vyhráli jste!" : `${mine.rank}. místo`}</h1>
              <p>Celkem {points(mine.total)}. {mine.rank === 1 ? "Máte nárok na první výběr z talíře s cukrovím." : "Díky za hru a veselé Vánoce."}</p>
              {view.summary && <SummaryList s={view.summary} />}
              {view.summary && <Share view={view} s={view.summary} />}
              <Reactions code={code} headers={headers} />
              {mine.rank === 1 && <Burst />}
            </>
          ) : (
            <>
              <h1>Vyhlašuje se</h1>
              <p>Dívejte se na televizi!</p>
              <Reactions code={code} headers={headers} />
            </>
          )}
        </section>
      )}

      {sheet && (
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Tým">
          <div>
            <h2>{view.me.name}</h2>
            <p>{view.me.members.join(", ")}</p>
            <TeamQr code={code} secret={me.secret} />
            <p className="hint">Kdo naskenuje tenhle kód, nastoupí k vám a uvidí stejné odpovědi.</p>
            <button className="big-btn" onClick={() => setSheet(false)}>Zpět do hry</button>
            <PhotoPick code={code} headers={headers} photo={view.me.photo} refresh={refresh} />
            <SizeSwitch text={text} />
            <button className="link" onClick={leave}>Odejít do jiného týmu</button>
          </div>
        </div>
      )}
    </main>
  );
}

function Answer({ q, view, value, editable, editing, setEditing, answer, saving, msg }: {
  q: TeamView["questions"][number]; view: TeamView; value: string; editable: boolean; editing: boolean; setEditing: (on: boolean) => void;
  answer: (qid: string, value: string, sent: boolean) => void; saving: string; msg: string;
}) {
  const tiles = q.type === "bool" ? [["ano", "Pravda"], ["ne", "Lež"]] as const : q.type === "choice" ? (q.options ?? []).map((o) => [o, o] as const) : null;
  const sent = q.sent && !editing;
  const who = q.by && view.me.members.length > 1 ? ` (${q.by})` : "";
  const status = msg || (saving === "retry" ? "Čekám na spojení…" : saving ? "Posílám…" : "");
  return (
    <section className="card quest-card">
      {q.emoji && <p className="ph-emo">{q.emoji}</p>}
      {q.image && <img className="ph-img" src={`/api/media/${q.image}`} alt="Obrázek k otázce" />}
      <h2>{nb(q.text)}</h2>
      {q.audio && view.phase === "question" && <p className="hint">Melodie hraje z televize.</p>}
      {tiles ? (
        <>
          <div className={`ptiles${q.result ? " over" : ""}`}>
            {tiles.map(([v, label], i) => (
              <button key={v} className={`tile${q.result?.answer === label ? " right" : ""}`} disabled={!editable} aria-pressed={value === v} onClick={() => answer(q.id, v, true)}>
                <Letter i={i} /><span>{label}</span>
              </button>
            ))}
          </div>
          {!q.result && <p className="saved" aria-live="polite">{status || (value ? `Uloženo${who}. ${editable ? "Klepnutím jinam odpověď změníte." : ""}` : editable ? "Klepněte na odpověď." : "")}</p>}
        </>
      ) : (
        <form className="write" onSubmit={(e) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); answer(q.id, value, true); }}>
          <div className="field">
            <input
              aria-label="Vaše odpověď" value={value} disabled={!editable || sent} maxLength={120}
              inputMode={q.type === "closest" ? "decimal" : "text"} enterKeyHint="send" autoComplete="off"
              placeholder={editable ? (q.type === "closest" ? "Váš tip" : "Pište sem") : "Bez odpovědi"}
              onChange={(e) => answer(q.id, e.target.value, false)}
            />
            {q.unit && <span>{q.unit}</span>}
          </div>
          {editable && (sent
            ? <><p className="done-bar">{value ? "Odesláno!" : "Tuhle necháváte být."}</p><button type="button" className="link" onClick={() => setEditing(true)}>Ještě to změnit</button></>
            : <><button className="big-btn" disabled={!value.trim()}>Odeslat odpověď</button>{!value.trim() && view.auto && <button type="button" className="link" onClick={() => answer(q.id, "", true)}>Nevíme, pojďme dál</button>}</>)}
          {!q.result && <p className="saved" aria-live="polite">{status || (value && !sent && editable ? `Rozepsané vidí i ostatní z týmu${who}.` : "")}</p>}
          {q.result && !q.result.points && <p className="right-was">Správně je <b>{q.result.answer}</b></p>}
        </form>
      )}
    </section>
  );
}

/** Fotka týmu na plátno, telefon ji ořízne a zmenší sám. */
function PhotoPick({ code, headers, photo, refresh }: { code: string; headers: Record<string, string>; photo: string | null; refresh: () => Promise<void> }) {
  const [msg, setMsg] = useState("");
  return (
    <div className="photo-pick">
      {photo && <img src={`/api/media/${photo}`} alt="Fotka vašeho týmu" />}
      <label className="big-btn blue">
        {msg === "busy" ? "Nahrávám…" : photo ? "Vyfotit znovu" : "Vyfotit tým"}
        <input type="file" accept="image/*" disabled={msg === "busy"} onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setMsg("busy");
          try {
            await api(`/api/games/${code}/photo`, { method: "POST", body: await square(file), headers: { ...headers, "content-type": "image/jpeg" } });
            await new Promise((r) => setTimeout(r, 300));
            await refresh();
            setMsg("");
          } catch (x) {
            setMsg((x as Error).message);
          }
        }} />
      </label>
      {msg && msg !== "busy" ? <p className="err" role="alert">{msg}</p> : !photo && <p className="hint">Fotka se ukáže v pořadí, na vyhlášení a na diplomu.</p>}
    </div>
  );
}

function Reactions({ code, headers }: { code: string; headers: Record<string, string> }) {
  const last = useRef(0);
  return (
    <div className="react-row" role="group" aria-label="Poslat reakci na televizi">
      {REACTIONS.map((e) => (
        <button key={e} aria-label={`Poslat ${e}`} onClick={() => {
          buzz(20);
          if (Date.now() - last.current < 700) return;
          last.current = Date.now();
          api(`/api/games/${code}/react`, { json: { e }, headers }).catch(() => {});
        }}>{e}</button>
      ))}
    </div>
  );
}

/** Obrázek s výsledkem k poslání do rodinného chatu. Kde sdílení nejde, stáhne se. */
function Share({ view, s }: { view: TeamView; s: Summary }) {
  const [msg, setMsg] = useState("");
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    resultCard({
      title: view.title, team: view.me.name, members: view.me.members.join(", "), place: s.rank === 1 ? "Vítězové!" : `${s.rank}. místo`, points: points(s.total),
      lines: [...(s.best ? [`Nejlepší kolo: ${s.best}`] : []), `Bodovali v ${s.correct} z ${s.count} otázek`],
      image: view.me.photo ? `/api/media/${view.me.photo}` : `/art/lodka-${view.me.color % COLORS.length}.webp`,
    }).then(setFile, () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!file) return null;
  return (
    <>
      <button className="big-btn" onClick={async () => {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file] }).catch((e) => e.name !== "AbortError" && setMsg("Sdílení se nepovedlo."));
          return;
        }
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }}>Poslat výsledek rodině</button>
      {msg && <p className="err" role="alert">{msg}</p>}
    </>
  );
}

/** V čem byl tým dobrý, stejné údaje jako na televizi. */
function SummaryList({ s }: { s: Summary }) {
  return (
    <ul className="sum-list">
      {s.best && <li>Nejlíp vám šlo kolo <b>{s.best}</b>, {points(s.bestPoints)} z {s.bestMax}.</li>}
      <li>Bodovali jste v <b>{s.correct}</b> z {s.count} otázek.</li>
      {s.solo > 0 && <li><b>{s.solo}×</b> jste odpověď věděli jako jediní.</li>}
    </ul>
  );
}

function Burst() {
  return <i className="burst" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ "--a": `${i * 20}deg`, "--d": `${70 + ((i * 37) % 60)}px`, background: COLORS[i % 6] } as React.CSSProperties} />)}</i>;
}

/** V přístavu loďka poslouchá klepnutí, na plátně ve stejnou chvíli vyskočí. */
function TapBoat({ view, code, headers }: { view: TeamView; code: string; headers: Record<string, string> }) {
  const [n, setN] = useState(0);
  const last = useRef(0);
  return (
    <button
      className="tap-boat"
      onClick={() => {
        setN((x) => x + 1);
        buzz(20);
        if (Date.now() - last.current < 1500) return;
        last.current = Date.now();
        api(`/api/games/${code}/wave`, { method: "POST", headers }).catch(() => {});
      }}
    >
      <span key={n} className={n ? "hop" : ""}><BoatPic color={view.me.color} emoji={view.me.emoji} className="hero" /></span>
      <b>Plujete! Klepněte na loďku</b>
      <small>a sledujte televizi</small>
    </button>
  );
}

/** Věta do kola Kdo to napsal?. Každý v týmu píše sám za sebe. */
function NoteCard({ code, headers, member, done }: { code: string; headers: Record<string, string>; member: string; done: boolean }) {
  const [prompt, setPrompt] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(done);
  const [err, setErr] = useState("");
  useEffect(() => setPrompt(Math.floor(Math.random() * PROMPTS.length)), []);
  useEffect(() => {
    if (done) setSaved(true);
  }, [done]);
  if (saved) return <div className="note-card"><p className="done-bar">Tvoje věta je v kvízu. Nikomu ji neříkej!</p><button className="link" onClick={() => setSaved(false)}>Napsat jinou</button></div>;
  return (
    <form className="note-card" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      setErr("");
      try {
        await api(`/api/games/${code}/note`, { json: { member, prompt, text }, headers });
        buzz(40);
        setSaved(true);
      } catch (x) {
        setErr((x as Error).message);
      }
      setBusy(false);
    }}>
      <h2>{member}, prozraď něco na sebe</h2>
      <p className="hint">{nb("V jednom kole ostatní hádají, kdo to napsal.")}</p>
      <label htmlFor="note">{nb(PROMPTS[prompt])}</label>
      <textarea id="note" rows={2} maxLength={90} value={text} onChange={(e) => setText(e.target.value)} />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="big-btn blue" disabled={busy || !text.trim()}>Tajně odeslat</button>
      <button type="button" className="link" onClick={() => setPrompt((p) => (p + 1) % PROMPTS.length)}>Dej mi jinou větu</button>
    </form>
  );
}

function TeamQr({ code, secret }: { code: string; secret: string }) {
  return <div className="team-qr"><Qr value={`${location.origin}/k/${code}#t=${secret}`} label="QR kód pro připojení k týmu" /></div>;
}
