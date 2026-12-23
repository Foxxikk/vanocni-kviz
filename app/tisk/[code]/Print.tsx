"use client";
import { useEffect, useState } from "react";
import { BoatPic } from "@/components/Game";
import { Qr } from "@/components/Qr";

export default function Print({ code }: { code: string }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  if (!origin) return null;
  const url = `${origin}/k/${code}`;
  const nice = url.replace(/^https?:\/\//, "");
  return (
    <main className="print">
      <div className="print-bar">
        <p>Tři listy A4: plakát ke dveřím, kartičky na stoly a záložní papírový list pro týmy bez telefonu.</p>
        <button className="btn dark" onClick={() => window.print()}>Vytisknout</button>
      </div>
      <section className="page poster">
        <h1>Vánoční kvíz u{"\u00a0"}Kolibů</h1>
        <Qr value={url} label="QR kód do hry" />
        <h2>Naskenujte a hrajte</h2>
        <p>Namiřte fotoaparát telefonu na kód a klepněte na odkaz. Nebo do prohlížeče napište <b>{nice}</b>.</p>
        <div className="poster-boats">{[0, 1, 2, 3, 4].map((c) => <BoatPic key={c} color={c} emoji={["🦌", "🐟", "⭐", "🔔", "🍪"][c]} />)}</div>
      </section>
      <section className="page cards">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="tcard">
            <Qr value={url} label="QR kód do hry" />
            <div>
              <h3>Vánoční kvíz u{"\u00a0"}Kolibů</h3>
              <p>Naskenujte kód. První u stolu založí tým, ostatní se k němu přidají.</p>
              <b>{nice}</b>
            </div>
          </div>
        ))}
      </section>
      <section className="page paper">
        {[0, 1].map((k) => (
          <div key={k} className="psheet">
            <h3>Odpovědní list</h3>
            <p><span>Tým</span><span>Kolo</span></p>
            <ol>{Array.from({ length: 10 }, (_, i) => <li key={i} />)}</ol>
          </div>
        ))}
      </section>
    </main>
  );
}
