"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BoatPic } from "@/components/Game";
import { markTrial } from "@/lib/bots";
import { api, store } from "@/lib/client";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [mine, setMine] = useState<string | null>(null);
  useEffect(() => setMine(store.get("kviz:posledni")), []);

  async function create(auto: boolean) {
    setBusy(auto ? "auto" : "host");
    setError("");
    try {
      const g = await api<{ code: string; key: string }>("/api/games", { json: { auto } });
      store.set(`kviz:klic:${g.code}`, g.key);
      store.set("kviz:posledni", g.code);
      router.push(`/moderator/${g.code}#k=${g.key}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy("");
    }
  }

  async function tryOut() {
    setBusy("trial");
    setError("");
    try {
      const g = await api<{ code: string; key: string }>("/api/games", { json: { trial: true } });
      store.set(`kviz:klic:${g.code}`, g.key);
      markTrial(g.code);
      router.push(`/platno/${g.code}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy("");
    }
  }

  return (
    <main className="home">
      <div className="home-fleet" aria-hidden="true">
        <BoatPic color={0} emoji="🦌" /><BoatPic color={2} emoji="⭐" /><BoatPic color={1} emoji="🍪" />
      </div>
      <h1 className="logo">Vánoční kvíz u{"\u00a0"}Kolibů</h1>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 4) router.push(`/k/${code}`);
        }}
      >
        <label htmlFor="code">Máte kód z televize?</label>
        <div className="home-code">
          <input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} placeholder="ABCD" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          <button className="big-btn" disabled={code.length !== 4}>Hrát</button>
        </div>
      </form>
      <section className="home-new">
        <h2>Založit nový kvíz</h2>
        <div>
          <button className="mode auto" onClick={() => create(true)} disabled={!!busy}>
            <b>Hra běží sama</b>
            <span>Televize čte otázky, hlídá čas i body. Hrát můžou všichni.</span>
          </button>
          <button className="mode" onClick={() => create(false)} disabled={!!busy}>
            <b>S moderátorem</b>
            <span>Jeden z vás čte otázky a posouvá hru vlastním tempem.</span>
          </button>
        </div>
        <button className="try" onClick={tryOut} disabled={!!busy}>Vyzkoušet nanečisto s roboty</button>
        {mine && <a href={`/moderator/${mine}`}>Pokračovat v kvízu {mine}</a>}
      </section>
      {error && <p className="err note-bar" role="alert">{error}</p>}
    </main>
  );
}
