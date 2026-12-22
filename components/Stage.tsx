"use client";
import { useEffect, useRef, useState } from "react";
import type { BoatSpec, Shot, World } from "@/lib/scene/world";
import { sfx } from "@/lib/sound";
import { COLORS } from "@/lib/teams";
import type { ScreenView } from "@/lib/types";
import { BoatPic } from "./Game";

export function shotOf(v: ScreenView): Shot {
  if (v.phase === "lobby") return "lobby";
  if (v.phase === "board") return "race";
  if (v.phase === "final") return v.shownRanks.length ? "podium" : "village";
  return v.phase === "marking" ? "village" : "harbor";
}

/** 3D scéna pod rozhraním. Kde nejde WebGL, zůstane obrázek vesničky a kreslené loďky. */
export function Stage({ view }: { view: ScreenView }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const [mode, setMode] = useState<"load" | "3d" | "flat">("load");
  const [sailed, setSailed] = useState(false);
  const els = useRef(new Map<string, HTMLElement>());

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

  const stage = `${view.phase}:${view.round?.id}`;
  useEffect(() => {
    setSailed(false);
    if (view.phase !== "board") return;
    const t = setTimeout(() => setSailed(true), 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const shot = shotOf(view);
  const max = Math.max(1, ...view.board.map((b) => b.total));
  const before = [...view.board].sort((a, b) => b.before - a.before);
  const complete = view.phase === "final" && view.shownRanks.includes(1);
  const boats: BoatSpec[] = view.teams.map((t) => {
    const row = view.board.find((b) => b.teamId === t.id);
    const res = view.reveal?.results.find((r) => r.teamId === t.id);
    const shown = view.phase === "final" && row && view.shownRanks.includes(row.rank);
    return {
      id: t.id, color: COLORS[t.color % COLORS.length], emoji: t.emoji, crew: t.members.length || 1, hop: t.wave,
      lit: view.phase === "question" ? view.answered.includes(t.id) : res ? res.points > 0 : view.phase === "lastcall" && view.auto ? view.ready.includes(t.id) : true,
      mood: res ? (res.points > 0 ? "happy" : "sad") : shown && row.rank === 1 ? "happy" : "calm",
      star: !!shown && row.rank === 1,
      progress: row ? Math.max(0, sailed ? row.total : row.before) / max : 0,
      lane: row ? (sailed ? view.board : before).indexOf(row) : 0,
      place: shown ? row.rank : undefined,
    };
  });
  const key = JSON.stringify(boats);
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    w.setShot(shot);
    w.setBoats(boats);
    w.setFireworks(complete);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, shot, complete, mode]);

  const big = view.teams.length > 8 ? " many" : "";
  return (
    <div className={`stage3d shot-${shot} ${mode}${big}`}>
      <canvas ref={canvas} />
      <div className="tags">
        {view.teams.map((t) => {
          const row = view.board.find((b) => b.teamId === t.id);
          const res = view.reveal?.results.find((r) => r.teamId === t.id);
          const spec = boats.find((b) => b.id === t.id)!;
          const typed = view.question && view.question.type !== "choice" && view.question.type !== "bool";
          if (view.phase === "final" && !spec.place) return null;
          if (view.phase === "marking") return null;
          return (
            <div key={t.id} className="tag" ref={(el) => { if (el) els.current.set(t.id, el); else els.current.delete(t.id); }} style={{ "--c": spec.color } as React.CSSProperties}>
              {mode === "flat" && <BoatPic color={t.color} emoji={t.emoji} lit={spec.lit} />}
              {shot === "race" ? <b className="tag-rank">{sailed && row ? `${row.rank}.` : ""}</b> : (
                <>
                  <b>{t.name}</b>
                  {view.phase === "lobby" && <small>{view.auto && view.ready.includes(t.id) ? "Připraveni" : t.members.join(", ")}</small>}
                  {res && typed && <small className={res.points ? "ok" : "no"}>{res.value || "bez odpovědi"}</small>}
                  {res && res.points > 0 && !view.round?.tiebreak && <em>+{res.points}</em>}
                  {view.jokers.includes(t.id) && view.phase !== "final" && <em className="x2">×2</em>}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
