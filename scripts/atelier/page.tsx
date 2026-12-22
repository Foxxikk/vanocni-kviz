// Výroba obrázků v public/art z herních 3D modelů. Zkopírujte do app/atelier/page.tsx, spusťte dev server a v konzoli volejte sprite(barva, svítí, hvězda, posádka) nebo world.snapshot().
"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { World } from "@/lib/scene/world";
import { makeBoat } from "@/lib/scene/models";
function sprite(color: string, lit: boolean, star: boolean, crew: number) {
  const c = document.createElement("canvas");
  const r = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(560, 560, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
  const s = new THREE.Scene();
  s.add(new THREE.HemisphereLight("#bcd0ff", "#5a3b50", 1.5));
  const d = new THREE.DirectionalLight("#ffe2bd", 2.1); d.position.set(3, 6, 8); s.add(d);
  const b = makeBoat(color, null); b.set({ lit, star, crew }); for (let i = 0; i < 60; i++) b.animate(i / 30, 1 / 30); s.add(b.root);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50); cam.position.set(0, 1.9, 10.2); cam.lookAt(0, 0.98, 0);
  r.render(s, cam); const u = c.toDataURL("image/webp", 0.9);
  const v = new THREE.Vector3(-0.42 - 0.56, 1.62, -0.34).project(cam); r.dispose(); r.forceContextLoss();
  return { u, flag: [(v.x + 1) / 2, (1 - v.y) / 2] };
}
export default function P() {
  const r = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const w = window as never as Record<string, unknown>; w.sprite = sprite; w.THREE = THREE; w.world = new World(r.current!, true); }, []);
  return <div style={{ position: "fixed", inset: 0 }}><canvas ref={r} style={{ width: "100%", height: "100%", display: "block" }} /></div>;
}
