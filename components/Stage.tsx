"use client";
import { useEffect, useRef, useState } from "react";
import type { BoatSpec, Shot, World } from "@/lib/scene/world";
import { sfx } from "@/lib/sound";
import { COLORS } from "@/lib/teams";
import type { ScreenView } from "@/lib/types";
import { BoatPic } from "./Game";

/** Scéna patří na začátek, mezi kola a na vyhlášení. U otázek a bodů by jen rušila. */
export function shotOf(v: ScreenView): Shot | null {
  if (v.phase === "lobby") return "lobby";
  if (v.phase === "intro") return "village";
  if (v.phase === "final") return v.shownRanks.length ? "podium" : "village";
  return null;
}

/** 3D scéna pod rozhraním. Kde nejde WebGL, zůstane obrázek vesničky a kreslené loďky. */
export function Stage({ view }: { view: ScreenView }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const [mode, setMode] = useState<"load" | "3d" | "flat">("load");
  const els = useRef(new Map<string, HTMLElement>());
  const shot = shotOf(view);

  useEffect(() => {
    let gone = false;
    import("@/lib/scene/world")
      .then(async ({ World }) => {
        // číslice na stupních vítězů se kreslí herním písmem, musí být stažené
        await document.fonts.load('40px "Titan One"').catch(() => {});
        if (gone || !canvas.current) return;
        const w = new World(canvas.current);
        w.labels = els.current;
        w.onFireworks = sfx.pop;
        w.start();
        world.current = w;
        setMode("3d");
      })
      .catch((e) => {
        console.warn("Scéna se nespustila, zůstává obrázek.", e);
        if (!gone) setMode("flat");
      });
    const size = () => world.current?.resize();
    window.addEventListener("resize", size);
    return () => {
      gone = true;
      window.removeEventListener("resize", size);
      world.current?.dispose();
      world.current = null;
    };
  }, []);

  const complete = view.phase === "final" && view.shownRanks.includes(1);
  const boats: BoatSpec[] = view.teams.map((t) => {
    const row = view.board.find((b) => b.teamId === t.id);
    const shown = view.phase === "final" && row && view.shownRanks.includes(row.rank);
    return {
      id: t.id, color: COLORS[t.color % COLORS.length], emoji: t.emoji, crew: t.members.length || 1, hop: t.wave, lit: true,
      mood: shown && row.rank === 1 ? "happy" : "calm", star: !!shown && row.rank === 1, place: shown ? row.rank : undefined,
    };
  });
  const key = JSON.stringify(boats);
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    w.pause(!shot);
    if (!shot) return;
    w.setShot(shot);
    w.setBoats(boats);
    w.setFireworks(complete);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, shot, complete, mode]);

  return (
    <div className={`stage3d ${shot ? `shot-${shot}` : "off"} ${mode}${view.teams.length > 8 ? " many" : ""}`}>
      <canvas ref={canvas} />
      {(shot === "lobby" || shot === "podium") && (
        <div className="tags">
          {view.teams.map((t) => {
            const spec = boats.find((b) => b.id === t.id)!;
            // jméno právě vyhlášeného týmu je velké na kartě pod stupni
            if (shot === "podium" && (!spec.place || spec.place === view.shownRanks[view.shownRanks.length - 1])) return null;
            return (
              <div key={t.id} className="tag" ref={(el) => { if (el) els.current.set(t.id, el); else els.current.delete(t.id); }} style={{ "--c": spec.color } as React.CSSProperties}>
                {mode === "flat" && <BoatPic color={t.color} emoji={t.emoji} />}
                <b>{t.name}</b>
                {shot === "lobby" && <small>{view.auto && view.ready.includes(t.id) ? "Připraveni" : t.members.join(", ")}</small>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
