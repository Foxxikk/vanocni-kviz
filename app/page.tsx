"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Boat } from "@/components/Boat";
import { api, store } from "@/lib/client";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mine, setMine] = useState<string | null>(null);
  useEffect(() => setMine(store.get("kviz:posledni")), []);

  async function create() {
    setBusy(true);
    setError("");
    try {
      const g = await api<{ code: string; key: string }>("/api/games", { json: {} });
      store.set(`kviz:klic:${g.code}`, g.key);
      store.set("kviz:posledni", g.code);
      router.push(`/moderator/${g.code}#k=${g.key}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="home water">
      <div className="home-boats" aria-hidden="true">
        {[0, 2, 1].map((c) => <Boat key={c} color={c} />)}
      </div>
      <h1>Vánoční kvíz</h1>
      <p>Hospodský kvíz pro celou rodinu. Otázky běží na televizi, týmy odpovídají z telefonu.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 4) router.push(`/k/${code}`);
        }}
      >
        <label htmlFor="code">Kód ze zdi nebo z televize</label>
        <div className="home-code">
          <input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4))} placeholder="ABCD" autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          <button className="btn gold" disabled={code.length !== 4}>Hrát</button>
        </div>
      </form>
      <div className="home-host">
        <button className="btn ghost" onClick={create} disabled={busy}>{busy ? "Zakládám…" : "Založit nový kvíz"}</button>
        {mine && <a className="btn ghost" href={`/moderator/${mine}`}>Pokračovat v kvízu {mine}</a>}
      </div>
      {error && <p className="err" role="alert">{error}</p>}
    </main>
  );
}
