"use client";
import { useEffect, useMemo, useState } from "react";
import { BoatPic } from "@/components/Game";
import { nb, points, store, useGame } from "@/lib/client";
import type { HostView } from "@/lib/types";

const PLACE = ["", "první místo", "druhé místo", "třetí místo", "čtvrté místo", "páté místo", "šesté místo", "sedmé místo", "osmé místo", "deváté místo", "desáté místo", "jedenácté místo", "dvanácté místo"];

/** Diplomy k vytištění, jeden list pro každý tým. */
export default function Diploma({ code }: { code: string }) {
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => setKey(store.get(`kviz:klic:${code}`)), [code]);
  const headers = useMemo(() => ({ "x-key": key ?? "" }), [key]);
  const { view, error } = useGame<HostView>(code, { role: "host", headers, every: 5000, enabled: !!key });
  if (key === null || error?.status === 403) return <main className="host center"><h1>Diplomy tiskne moderátor</h1><p>Otevřete je na zařízení, kde kvíz vznikl.</p></main>;
  if (!view) return <main className="host center"><p>{error ? error.message : "Připravuji diplomy…"}</p></main>;
  if (view.phase !== "final") return <main className="host center"><h1>Ještě není dohráno</h1><p>Diplomy budou připravené po vyhlášení výsledků.</p></main>;
  const date = new Date().toLocaleDateString("cs-CZ", { day: "numeric", month: "long", year: "numeric" });
  return (
    <main className="print">
      <div className="print-bar">
        <p>Diplomy pro všechny týmy, jeden na list A4.</p>
        <button className="btn dark" onClick={() => window.print()}>Vytisknout</button>
      </div>
      {view.board.map((b) => {
        const t = view.teams.find((x) => x.id === b.teamId)!;
        return (
          <section key={t.id} className="page diploma">
            <p>{nb(view.title)}</p>
            <h1>Diplom</h1>
            {t.photo ? <img className="dphoto" src={`/api/media/${t.photo}`} alt="" /> : <BoatPic color={t.color} emoji={t.emoji} />}
            <h2>{t.name}</h2>
            <p className="who">{t.members.join(", ")}</p>
            <h3>{PLACE[b.rank]}</h3>
            <p>{points(b.total)}</p>
            <p className="date">{date}</p>
          </section>
        );
      })}
    </main>
  );
}
