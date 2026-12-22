"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Boat } from "@/components/Boat";
import { Qr } from "@/components/Qr";
import { api, ApiError, nb, points, store, useGame, useLeft, useWakeLock } from "@/lib/client";
import { COLORS, EMOJI, NAME_IDEAS } from "@/lib/teams";
import type { ScreenView, TeamView } from "@/lib/types";

interface Me {
  secret: string;
  member: string;
}

export default function Phone({ code }: { code: string }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [invite, setInvite] = useState<string | null>(null);
  const key = `kviz:tym:${code}`;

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

  if (me === undefined) return <main className="phone" />;
  return me ? <Play code={code} me={me} leave={() => save(null)} /> : <Join code={code} invite={invite} done={save} />;
}

function Join({ code, invite, done }: { code: string; invite: string | null; done: (m: Me) => void }) {
  const { view, error } = useGame<ScreenView>(code, { role: "screen", every: 2500 });
  const [member, setMember] = useState("");
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState(EMOJI[0]);
  const [mode, setMode] = useState<"new" | "join">("new");
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const idea = useRef(0);
  useEffect(() => {
    setMember(store.get("kviz:jmeno") ?? "");
    idea.current = Math.floor(Math.random() * NAME_IDEAS.length);
    setEmoji(EMOJI[Math.floor(Math.random() * EMOJI.length)]);
  }, []);

  if (!view) {
    return (
      <main className="phone center">
        {error?.status === 404 ? (
          <>
            <h1>Kód {code} nikam nevede</h1>
            <p>Naskenujte QR kód z televize ještě jednou, nebo kód opište ručně.</p>
            <a className="btn dark" href="/">Zadat kód</a>
          </>
        ) : <p>{error ? error.message : "Načítám kvíz…"}</p>}
      </main>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!member.trim()) return setErr("Napište svoje jméno.");
    if (!invite && mode === "new" && !name.trim()) return setErr("Vymyslete jméno týmu.");
    if (!invite && mode === "join" && !pick) return setErr("Vyberte tým, ke kterému patříte.");
    setBusy(true);
    try {
      const body = invite ? { member, secret: invite } : mode === "new" ? { member, name, emoji } : { member, teamId: pick };
      const r = await api<{ secret: string }>(`/api/games/${code}/join`, { json: body });
      done({ secret: r.secret, member: member.trim() });
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="phone">
      <form className="join" onSubmit={submit}>
        <h1>{view.title}</h1>
        <label>
          Jak ti říkají?
          <input value={member} onChange={(e) => setMember(e.target.value)} maxLength={20} placeholder="Třeba Babička" autoComplete="given-name" />
        </label>
        {invite ? <p className="hint">Tenhle kód tě připojí rovnou k týmu, který ti ho ukázal.</p> : (
          <>
            {view.teams.length > 0 && (
              <div className="seg" role="group" aria-label="Založit tým, nebo se přidat">
                <button type="button" aria-pressed={mode === "new"} onClick={() => setMode("new")}>Založit tým</button>
                <button type="button" aria-pressed={mode === "join"} onClick={() => setMode("join")}>Přidat se k týmu</button>
              </div>
            )}
            {mode === "new" ? (
              <>
                <label>
                  Jméno týmu
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder={NAME_IDEAS[idea.current]} autoComplete="off" />
                </label>
                <button type="button" className="link" onClick={() => setName(NAME_IDEAS[idea.current++ % NAME_IDEAS.length])}>Vymyslet za nás</button>
                <fieldset>
                  <legend>Znak týmu</legend>
                  <div className="emoji-grid">
                    {EMOJI.map((x) => <button type="button" key={x} aria-pressed={x === emoji} aria-label={`Znak ${x}`} onClick={() => setEmoji(x)}>{x}</button>)}
                  </div>
                </fieldset>
              </>
            ) : (
              <div className="team-pick">
                {view.teams.map((t) => (
                  <button type="button" key={t.id} aria-pressed={pick === t.id} onClick={() => setPick(t.id)} style={{ "--c": COLORS[t.color] } as React.CSSProperties}>
                    <span>{t.emoji}</span>
                    <b>{t.name}</b>
                    <small>{t.members.join(", ")}</small>
                  </button>
                ))}
              </div>
            )}
          </>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn dark big" disabled={busy}>{busy ? "Připojuji…" : invite || mode === "join" ? "Přidat se" : "Založit tým"}</button>
      </form>
    </main>
  );
}

function Play({ code, me, leave }: { code: string; me: Me; leave: () => void }) {
  const headers = useMemo(() => ({ "x-team": me.secret }), [me.secret]);
  const { view, error, refresh, offset } = useGame<TeamView>(code, { role: "team", headers, every: 1300 });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [idx, setIdx] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState<"" | "busy" | "retry">("");
  const queue = useRef(new Map<string, string>());
  const working = useRef(false);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useWakeLock(true);

  const flush = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    while (queue.current.size) {
      const [qid, value] = queue.current.entries().next().value!;
      setSaving("busy");
      try {
        await api(`/api/games/${code}/answer`, { json: { qid, value, by: me.member }, headers });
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
      if (queue.current.get(qid) === value) queue.current.delete(qid);
      else continue;
      // jiná instance serveru může ještě čtvrt vteřiny vracet starou verzi
      await new Promise((r) => setTimeout(r, 300));
      await refresh();
      if (!queue.current.has(qid)) setDrafts(({ [qid]: _gone, ...rest }) => rest);
    }
    setSaving("");
    working.current = false;
  }, [code, headers, me.member, refresh]);

  const answer = (qid: string, value: string, now: boolean) => {
    setDrafts((d) => ({ ...d, [qid]: value }));
    queue.current.set(qid, value);
    clearTimeout(typing.current);
    if (now) flush();
    else typing.current = setTimeout(flush, 450);
  };

  // nová otázka nebo odhalení přepne telefon na to, co je na plátně
  const stage = view ? `${view.phase}:${view.round?.id}:${view.q}` : "";
  useEffect(() => {
    if (!view) return;
    if (view.phase === "question" || view.phase === "reveal") setIdx(view.q);
    if (view.phase === "lastcall") {
      const empty = view.questions.findIndex((q) => !q.value);
      setIdx(empty < 0 ? 0 : empty);
    }
    if (view.phase === "intro") setMsg("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const left = useLeft(view?.phase === "lastcall" || view?.phase === "question" ? view.deadline : null, offset);

  if (error?.status === 401) {
    return (
      <main className="phone center">
        <h1>Váš tým ve hře není</h1>
        <p>Moderátor ho odebral, nebo začal nový kvíz.</p>
        <button className="btn dark" onClick={leave}>Připojit se znovu</button>
      </main>
    );
  }
  if (!view) return <main className="phone center"><p>{error ? error.message : "Načítám kvíz…"}</p></main>;

  const q = view.questions[Math.min(idx, view.questions.length - 1)];
  const mine = view.board.find((b) => b.teamId === view.me.id);
  const editable = view.open && (view.phase !== "lastcall" || (left ?? 1) > 0);
  const val = (x: { id: string; value: string }) => drafts[x.id] ?? x.value;
  const showQs = ["question", "lastcall", "marking", "reveal"].includes(view.phase) && q;
  const gained = view.questions.reduce((s, x) => s + (x.result?.points ?? 0), 0);

  return (
    <main className="phone" style={{ "--c": COLORS[view.me.color] } as React.CSSProperties}>
      <header className="ph-head">
        <button onClick={() => setSheet(true)} aria-label="Zobrazit tým">
          <span className="ph-emoji">{view.me.emoji}</span>
          <b>{view.me.name}</b>
          <small>{view.me.members.length > 1 ? `${view.me.members.length} u stolu` : "Přizvat další"}</small>
        </button>
        {left !== null && <span className={`ph-time${left <= 10 ? " low" : ""}`}>{Math.ceil(left)} s</span>}
      </header>

      {error && <p className="offline" role="status">Bez spojení. Odpovědi se odešlou, jakmile se vrátí.</p>}

      {view.phase === "lobby" && (
        <section className="ph-card center">
          <div className="ph-boat"><Boat color={view.me.color} /></div>
          <h1>Plujete!</h1>
          <p>Vaše loďka už je na televizi. Než se začne, přizvěte zbytek stolu: ať si naskenují tenhle kód.</p>
          <TeamQr code={code} secret={me.secret} />
        </section>
      )}

      {view.phase === "intro" && view.round && (
        <section className="ph-card center">
          <p className="ph-no">{view.roundNo}. kolo</p>
          <h1>{view.round.title}</h1>
          <p>{nb(view.round.intro)}</p>
          <Joker view={view} code={code} headers={headers} refresh={refresh} />
        </section>
      )}

      {showQs && (
        <>
          <nav className="chips" aria-label="Otázky v kole">
            {view.questions.map((x, i) => (
              <button key={x.id} aria-current={i === idx} className={x.result ? (x.result.points ? "ok" : "no") : val(x) ? "filled" : ""} onClick={() => setIdx(i)} aria-label={`Otázka ${i + 1}${val(x) ? ", vyplněná" : ", prázdná"}`}>
                {i + 1}
              </button>
            ))}
          </nav>
          {view.phase === "lastcall" && editable && <p className="banner">Poslední minuta. Zkontrolujte si odpovědi, pak se list uzavře.</p>}
          {((view.phase === "lastcall" && !editable) || view.phase === "marking") && <p className="banner">Odevzdáno. Moderátor opravuje.</p>}
          <section className="ph-card" key={q.id}>
            {q.emoji && <p className="ph-emo">{q.emoji}</p>}
            {q.image && <img className="ph-img" src={`/api/media/${q.image}`} alt="Obrázek k otázce" />}
            <h2>{nb(q.text)}</h2>
            {q.audio && view.phase === "question" && <p className="hint">Melodie hraje z televize. Přehrát znovu ji může moderátor.</p>}
            {q.type === "choice" || q.type === "bool" ? (
              <div className={`opts ${q.type}`}>
                {(q.type === "bool" ? [["ano", "Pravda"], ["ne", "Lež"]] : (q.options ?? []).map((o) => [o, o])).map(([v, label], i) => (
                  <button key={v} disabled={!editable} aria-pressed={val(q) === v} className={q.result?.answer === label ? "right" : ""} onClick={() => answer(q.id, v, true)}>
                    {q.type === "choice" && <i>{"ABCDEF"[i]}</i>}
                    {label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="line">
                <input
                  aria-label="Vaše odpověď"
                  value={val(q)}
                  disabled={!editable}
                  maxLength={120}
                  inputMode={q.type === "closest" ? "decimal" : "text"}
                  placeholder={editable ? (q.type === "closest" ? "Váš tip" : "Pište sem") : "Bez odpovědi"}
                  autoComplete="off"
                  onChange={(e) => answer(q.id, e.target.value, false)}
                  onBlur={() => flush()}
                />
                {q.unit && <span>{q.unit}</span>}
              </div>
            )}
            {q.result ? (
              <p className={`verdict ${q.result.points ? "ok" : "no"}`}>
                {q.result.points ? `Správně, ${points(q.result.points)}.` : val(q) ? "Tentokrát vedle." : "Bez odpovědi."} {!q.result.points && <>Bylo to <b>{q.result.answer}</b>.</>}
              </p>
            ) : (
              <p className="saved" aria-live="polite">
                {msg || (saving === "retry" ? "Čekám na spojení…" : saving ? "Ukládám…" : val(q) ? `Uloženo${q.by && view.me.members.length > 1 ? ` (${q.by})` : ""}` : editable ? "Odpověď můžete měnit až do konce kola." : "")}
              </p>
            )}
          </section>
          {view.phase === "reveal" && <p className="ph-sum">V tomhle kole zatím {points(gained)}{view.me.joker === view.round?.id ? ", žolík je zdvojnásobí" : ""}.</p>}
        </>
      )}

      {view.phase === "board" && mine && (
        <section className="ph-card center">
          <p className="ph-no">Průběžné pořadí</p>
          <h1>{mine.rank}. místo</h1>
          <p>{points(mine.total)}, z toho {mine.gained} za poslední kolo{mine.joker ? " (se žolíkem)" : ""}.</p>
          <ol className="mini-board">
            {view.board.map((b) => {
              const t = view.teams.find((x) => x.id === b.teamId);
              return <li key={b.teamId} className={b.teamId === view.me.id ? "me" : ""}><span>{b.rank}.</span><b>{t?.emoji} {t?.name}</b><span>{b.total}</span></li>;
            })}
          </ol>
        </section>
      )}

      {view.phase === "final" && (
        <section className="ph-card center">
          {view.finalShown && mine ? (
            <>
              <div className="ph-boat"><Boat color={view.me.color} star={mine.rank === 1} /></div>
              <h1>{mine.rank === 1 ? "Vyhráli jste!" : `${mine.rank}. místo`}</h1>
              <p>Celkem {points(mine.total)}. {mine.rank === 1 ? "Máte nárok na první výběr z talíře s cukrovím." : "Díky za hru a veselé Vánoce."}</p>
            </>
          ) : (
            <>
              <h1>Vyhlašuje se</h1>
              <p>Dívejte se na televizi.</p>
            </>
          )}
        </section>
      )}

      {sheet && (
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Tým">
          <div>
            <h2>{view.me.emoji} {view.me.name}</h2>
            <p>{view.me.members.join(", ")}</p>
            <TeamQr code={code} secret={me.secret} />
            <p className="hint">Kdo naskenuje tenhle kód, přidá se k vašemu týmu a uvidí stejné odpovědi.</p>
            <button className="btn dark" onClick={() => setSheet(false)}>Zavřít</button>
            <button className="link" onClick={leave}>Odejít do jiného týmu</button>
          </div>
        </div>
      )}
    </main>
  );
}

function TeamQr({ code, secret }: { code: string; secret: string }) {
  return <div className="team-qr"><Qr value={`${location.origin}/k/${code}#t=${secret}`} label="QR kód pro připojení k týmu" /></div>;
}

function Joker({ view, code, headers, refresh }: { view: TeamView; code: string; headers: Record<string, string>; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const here = view.me.joker === view.round?.id;
  if (view.me.joker && !here) return <p className="hint">Žolíka už jste vsadili v jiném kole.</p>;
  const set = async (on: boolean) => {
    setBusy(true);
    setErr("");
    try {
      await api(`/api/games/${code}/joker`, { json: { on }, headers });
      await new Promise((r) => setTimeout(r, 300));
      await refresh();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <div className="joker">
      <button className={`joker-card${here ? " on" : ""}`} aria-pressed={here} disabled={busy} onClick={() => set(!here)}>
        <span>×2</span>
        <b>{here ? "Žolík je vsazený" : "Vsadit žolíka"}</b>
        <small>{here ? "Klepnutím ho vezmete zpět" : "Zdvojnásobí body z tohohle kola, máte jen jednoho"}</small>
      </button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}
