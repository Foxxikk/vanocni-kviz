import * as THREE from "three";

/** Všechny modely vznikají v kódu, hra nestahuje žádné soubory s grafikou. */

const std = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let glowTex: THREE.Texture | null = null;
export function glow(color: THREE.ColorRepresentation, size: number, opacity = 1) {
  glowTex ??= canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.2, "rgba(255,255,255,.5)");
    g.addColorStop(0.5, "rgba(255,255,255,.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size);
  return s;
}

let flameTex: THREE.Texture | null = null;
function flame() {
  flameTex ??= canvas(64, 128, (c) => {
    const drop = (k: number, fill: string | CanvasGradient) => {
      c.save();
      c.translate(32, 118);
      c.scale(k, k);
      c.beginPath();
      c.moveTo(0, -112);
      c.bezierCurveTo(16, -72, 29, -46, 29, -26);
      c.bezierCurveTo(29, -8, 15, 2, 0, 2);
      c.bezierCurveTo(-15, 2, -29, -8, -29, -26);
      c.bezierCurveTo(-29, -46, -16, -72, 0, -112);
      c.fillStyle = fill;
      c.fill();
      c.restore();
    };
    const g = c.createLinearGradient(0, 118, 0, 6);
    g.addColorStop(0, "#ff7a1a");
    g.addColorStop(0.5, "#ffae2b");
    g.addColorStop(1, "#ffd84a");
    drop(1, g);
    drop(0.58, "#fff3c4");
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  s.center.set(0.5, 0.06);
  return s;
}

/* ---------- loďka ze skořápky ---------- */

const BX = 1.32, BY = 0.82, BZ = 0.98;
const outline = (a: number) => {
  const c = Math.cos(a), s = Math.sin(a);
  // špičaté konce jako u půlky ořechu
  return [c * BX * (1 + 0.13 * Math.abs(c) ** 6), s * BZ * (1 - 0.06 * Math.abs(c) ** 2)] as const;
};

let shellGeo: THREE.BufferGeometry | null = null, innerGeo: THREE.BufferGeometry | null = null, rimGeo: THREE.BufferGeometry | null = null;
function shellGeometry() {
  if (shellGeo) return shellGeo;
  const U = 96, V = 26;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const light = new THREE.Color("#c98a50"), dark = new THREE.Color("#6d3f1c"), c = new THREE.Color();
  for (let v = 0; v <= V; v++) {
    const p = (v / V) * (Math.PI / 2);
    for (let u = 0; u <= U; u++) {
      const a = (u / U) * Math.PI * 2;
      const [ox, oz] = outline(a);
      const groove = Math.sin(a * 9 + Math.sin(p * 5 + a * 2) * 0.9) * 0.6 + Math.sin(a * 17 + p * 7) * 0.4;
      const deep = Math.max(0, -groove) * Math.sin(p * 2 + 0.15);
      const r = Math.cos(p) * (1 - deep * 0.075);
      pos.push(ox * r, -Math.sin(p) * BY * (1 - deep * 0.05), oz * r);
      c.copy(light).lerp(dark, Math.min(1, deep * 1.25 + (v / V) * 0.25));
      col.push(c.r, c.g, c.b);
      if (u < U && v < V) {
        const i = v * (U + 1) + u;
        idx.push(i, i + 1, i + U + 1, i + 1, i + U + 2, i + U + 1);
      }
    }
  }
  shellGeo = new THREE.BufferGeometry();
  shellGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  shellGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  shellGeo.setIndex(idx);
  shellGeo.computeVertexNormals();
  return shellGeo;
}
function rimGeometry() {
  if (rimGeo) return rimGeo;
  const U = 72, pos: number[] = [], idx: number[] = [];
  for (let u = 0; u <= U; u++) {
    const [x, z] = outline((u / U) * Math.PI * 2);
    pos.push(x, 0, z, x * 0.985, 0.045, z * 0.985, x * 0.875, 0.045, z * 0.86, x * 0.86, -0.02, z * 0.845);
    if (u < U) for (let k = 0; k < 3; k++) {
      const i = u * 4 + k;
      idx.push(i, i + 1, i + 4, i + 1, i + 5, i + 4);
    }
  }
  rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  rimGeo.setIndex(idx);
  rimGeo.computeVertexNormals();
  return rimGeo;
}

/** Perníkový panáček: tělo vytažené z obrysu, cukrová poleva jako samolepka zepředu. */
let manGeo: THREE.BufferGeometry | null = null, manFace: THREE.Texture | null = null;
function gingerbreadMan() {
  if (!manGeo) {
    const s = new THREE.Shape();
    s.moveTo(0, 0.27);
    s.bezierCurveTo(-0.06, 0.12, -0.08, 0.02, -0.2, 0);
    s.bezierCurveTo(-0.34, -0.02, -0.36, 0.17, -0.26, 0.24);
    s.bezierCurveTo(-0.19, 0.3, -0.18, 0.4, -0.2, 0.47);
    s.bezierCurveTo(-0.3, 0.44, -0.44, 0.44, -0.45, 0.56);
    s.bezierCurveTo(-0.46, 0.69, -0.32, 0.7, -0.17, 0.67);
    s.bezierCurveTo(-0.36, 0.84, -0.27, 1.14, 0, 1.14);
    s.bezierCurveTo(0.27, 1.14, 0.36, 0.84, 0.17, 0.67);
    s.bezierCurveTo(0.32, 0.7, 0.46, 0.69, 0.45, 0.56);
    s.bezierCurveTo(0.44, 0.44, 0.3, 0.44, 0.2, 0.47);
    s.bezierCurveTo(0.18, 0.4, 0.19, 0.3, 0.26, 0.24);
    s.bezierCurveTo(0.36, 0.17, 0.34, -0.02, 0.2, 0);
    s.bezierCurveTo(0.08, 0.02, 0.06, 0.12, 0, 0.27);
    manGeo = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3, curveSegments: 10 });
    manGeo.translate(0, 0, -0.05);
    manFace = canvas(256, 256, (c) => {
      const X = (x: number) => 128 + x * 200, Y = (y: number) => 246 - y * 200;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.strokeStyle = c.fillStyle = "#fffaf0";
      const dot = (x: number, y: number, r: number, f = "#fffaf0") => { c.fillStyle = f; c.beginPath(); c.arc(X(x), Y(y), r, 0, 7); c.fill(); };
      dot(-0.09, 0.95, 12); dot(0.09, 0.95, 12);
      dot(-0.085, 0.945, 6, "#2b1408"); dot(0.095, 0.945, 6, "#2b1408");
      dot(-0.16, 0.84, 9, "#f0806c"); dot(0.16, 0.84, 9, "#f0806c");
      c.lineWidth = 7;
      c.beginPath(); c.arc(X(0), Y(0.87), 17, 0.3, Math.PI - 0.3); c.stroke();
      dot(0, 0.56, 9, "#d7263d"); dot(0, 0.42, 9, "#d7263d");
      c.lineWidth = 6;
      const zig = (pts: number[][]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)))); c.stroke(); };
      zig([[-0.37, 0.66], [-0.34, 0.6], [-0.38, 0.55], [-0.34, 0.48]]);
      zig([[0.37, 0.66], [0.34, 0.6], [0.38, 0.55], [0.34, 0.48]]);
      zig([[-0.3, 0.16], [-0.24, 0.12], [-0.18, 0.16], [-0.13, 0.11]]);
      zig([[0.3, 0.16], [0.24, 0.12], [0.18, 0.16], [0.13, 0.11]]);
    });
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(manGeo, manMat));
  const face = new THREE.Mesh(manPlane, manFaceMat(manFace!));
  face.position.set(0, 0.59, 0.09);
  g.add(face);
  return g;
}
const manMat = std("#b9692c", { roughness: 0.85 });
const manPlane = new THREE.PlaneGeometry(1.28, 1.28);
let faceMat: THREE.MeshStandardMaterial | null = null;
const manFaceMat = (map: THREE.Texture) => (faceMat ??= new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.4, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.18 }));

const shellMat = std("#ffffff", { vertexColors: true, roughness: 0.62 });
const rimMat = std("#e0a566", { roughness: 0.55, side: THREE.DoubleSide });
const innerMat = std("#4a2710", { side: THREE.BackSide, roughness: 0.9 });
const deckMat = std("#5e3417", { roughness: 0.95 });
const pickMat = std("#e8c48d", { roughness: 0.6 });

const SEATS = [[0.72, 0.18, -0.25], [-0.2, 0.42, 0.12], [0.36, -0.3, 0.1], [-0.86, 0.12, 0.35]] as const;

export interface Boat {
  root: THREE.Group;
  hull: THREE.Group;
  crew: THREE.Group[];
  set(o: { lit: boolean; crew: number; star: boolean }): void;
  animate(t: number, dt: number): void;
  light: number;
  dispose(): void;
}

export function makeBoat(color: string, emoji: string | null): Boat {
  const root = new THREE.Group(), hull = new THREE.Group();
  root.add(hull);
  const own: { dispose(): void }[] = [];
  innerGeo ??= shellGeometry().clone().scale(0.87, 0.8, 0.855);
  hull.add(new THREE.Mesh(shellGeometry(), shellMat), new THREE.Mesh(innerGeo, innerMat), new THREE.Mesh(rimGeometry(), rimMat));
  const deck = new THREE.Mesh(new THREE.CircleGeometry(1, 32), deckMat);
  deck.rotation.x = -Math.PI / 2;
  deck.scale.set(1.02, 0.74, 1);
  deck.position.y = -0.3;
  hull.add(deck);

  // svíčka v barvě týmu
  const waxMat = std(color, { roughness: 0.45, emissive: color, emissiveIntensity: 0.12 });
  own.push(waxMat);
  const candle = new THREE.Group();
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 1.0, 20), waxMat);
  wax.position.y = 0.2;
  candle.add(wax);
  for (let i = 0; i < 6; i++) {
    const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.08 + ((i * 37) % 5) * 0.05, 4, 8), waxMat);
    const a = (i / 6) * Math.PI * 2;
    drip.position.set(Math.cos(a) * 0.165, 0.64 - ((i * 37) % 5) * 0.025, Math.sin(a) * 0.165);
    candle.add(drip);
  }
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 6), std("#20140c"));
  wick.position.y = 0.75;
  const fire = flame();
  fire.scale.set(0.34, 0.68, 1);
  fire.position.y = 0.74;
  const halo = glow("#ffb347", 2.6, 0.75);
  halo.position.y = 0.98;
  candle.add(wick, fire, halo);
  candle.position.set(0.16, 0, 0.02);
  hull.add(candle);

  // praporek se znakem týmu
  const flagTex = canvas(256, 192, (c) => {
    c.fillStyle = "#fff8ea";
    c.fillRect(0, 0, 256, 192);
    c.fillStyle = color;
    c.fillRect(0, 0, 256, 26);
    c.fillRect(0, 166, 256, 26);
    if (emoji) {
      c.font = '116px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(emoji, 128, 101);
    }
  });
  const flagGeo = new THREE.PlaneGeometry(1.12, 0.84, 10, 1);
  flagGeo.translate(-0.56, 0, 0);
  const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8, emissive: "#ffffff", emissiveMap: flagTex, emissiveIntensity: 0.32 });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  const base = (flagGeo.attributes.position.array as Float32Array).slice();
  flag.position.set(0, 1.62, 0);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 8), pickMat);
  pole.position.y = 0.88;
  const mast = new THREE.Group();
  mast.add(pole, flag);
  mast.position.set(-0.42, 0, -0.34);
  hull.add(mast);
  own.push(flagTex, flagGeo, flagMat);

  const star = new THREE.Mesh(starGeometry(), new THREE.MeshStandardMaterial({ color: "#ffd75e", emissive: "#ffb51f", emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.2 }));
  const starGlow = glow("#ffd97a", 4.4, 0.6);
  star.add(starGlow);
  star.position.set(0.1, 2.75, 0);
  star.scale.setScalar(0.62);
  star.visible = false;
  hull.add(star);

  const crew = SEATS.map(([x, z, r]) => {
    const m = gingerbreadMan();
    m.scale.setScalar(0.92);
    m.position.set(x, -0.16, z);
    m.rotation.y = r;
    m.visible = false;
    hull.add(m);
    return m;
  });

  let on = true, level = 0;
  const boat: Boat = {
    root, hull, crew, light: 0,
    set(o) {
      on = o.lit;
      star.visible = o.star;
      crew.forEach((m, i) => (m.visible = i < Math.max(1, Math.min(4, o.crew))));
    },
    animate(t, dt) {
      level += ((on ? 1 : 0) - level) * Math.min(1, dt * 7);
      const f = 1 + Math.sin(t * 13) * 0.05 + Math.sin(t * 21 + 1.3) * 0.04;
      fire.visible = level > 0.03;
      fire.scale.set(0.34 * level * (2 - f), 0.68 * level * f, 1);
      halo.material.opacity = 0.75 * level * f;
      waxMat.emissiveIntensity = 0.1 + 0.3 * level;
      boat.light = level * f;
      const p = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(base[i * 3] * 4.5 + t * 3.4) * 0.09 * -base[i * 3]);
      p.needsUpdate = true;
      star.rotation.y = t * 1.3;
    },
    dispose: () => own.forEach((x) => x.dispose()),
  };
  return boat;
}

let starGeo: THREE.BufferGeometry | null = null;
export function starGeometry() {
  if (starGeo) return starGeo;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.44 : 1;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  starGeo = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 3 });
  starGeo.translate(0, 0, -0.09);
  return starGeo;
}

/* ---------- vesnička ---------- */

const icing = std("#fff6e9", { roughness: 0.5 });
const snowMat = std("#dbe6fb", { roughness: 0.9 });
const cane = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    t ??= canvas(64, 64, (c) => {
      c.fillStyle = "#fff8ef";
      c.fillRect(0, 0, 64, 64);
      c.strokeStyle = "#d7263d";
      c.lineWidth = 16;
      for (let i = -64; i < 128; i += 32) { c.beginPath(); c.moveTo(i, 64); c.lineTo(i + 64, 0); c.stroke(); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 });
  };
})();

export function candyCane(h = 2.4) {
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, h * 0.72, 0)];
  for (let i = 1; i <= 8; i++) {
    const a = Math.PI - (i / 8) * Math.PI;
    pts.push(new THREE.Vector3(h * 0.17 + Math.cos(a) * h * 0.17, h * 0.76 + Math.sin(a) * h * 0.2, 0));
  }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, h * 0.05, 10);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 1);
  return new THREE.Mesh(g, cane());
}

function wallTexture(seed: number, w: number, lit: boolean) {
  const paint = (c: CanvasRenderingContext2D, night: boolean) => {
    c.fillStyle = night ? "#000" : ["#a65b28", "#8f4a20", "#b56a33"][seed % 3];
    c.fillRect(0, 0, 512, 384);
    if (!night) {
      for (let i = 0; i < 500; i++) { c.fillStyle = i % 2 ? "rgba(60,25,5,.12)" : "rgba(255,210,150,.1)"; c.fillRect((i * 97) % 512, (i * 61) % 384, 3, 3); }
      c.strokeStyle = "#fff7ea"; c.lineWidth = 12; c.lineCap = "round"; c.setLineDash([1, 20]);
      c.strokeRect(12, 12, 488, 360); c.setLineDash([]);
    }
    const win = (x: number, y: number, s: number) => {
      const g = c.createRadialGradient(x, y + 10, 4, x, y, s);
      g.addColorStop(0, "#fff0b0"); g.addColorStop(1, "#ff9a2c");
      c.fillStyle = g;
      c.beginPath(); c.roundRect(x - s * 0.62, y - s * 0.72, s * 1.24, s * 1.44, [s * 0.6, s * 0.6, 8, 8]); c.fill();
      c.strokeStyle = night ? "#1a0a02" : "#fff7ea"; c.lineWidth = night ? 7 : 11; c.stroke();
      c.lineWidth = 7; c.beginPath(); c.moveTo(x, y - s * 0.7); c.lineTo(x, y + s * 0.7); c.moveTo(x - s * 0.6, y); c.lineTo(x + s * 0.6, y); c.stroke();
    };
    if (w > 1) {
      win(118, 190, 66); win(394, 190, 66);
      c.fillStyle = night ? "#2a0d04" : "#d7263d";
      c.beginPath(); c.roundRect(206, 168, 100, 216, [50, 50, 0, 0]); c.fill();
      if (!night) { c.strokeStyle = "#fff7ea"; c.lineWidth = 11; c.stroke(); c.fillStyle = "#ffd75e"; c.beginPath(); c.arc(284, 284, 8, 0, 7); c.fill(); }
      else { c.fillStyle = "#ffb648"; c.beginPath(); c.arc(256, 212, 22, 0, 7); c.fill(); }
      if (!night) ["#d7263d", "#2fae72", "#ffc24b", "#4cb8f0"].forEach((f, i) => { c.fillStyle = f; for (const x of [44 + i * 48, 330 + i * 48]) { c.beginPath(); c.arc(x, 320, 13, 0, 7); c.fill(); } });
    } else win(256, 180, 80);
  };
  return lit ? canvas(512, 384, (c) => paint(c, true)) : canvas(512, 384, (c) => paint(c, false));
}

export function gingerbreadHouse(seed: number, w = 3, d = 2.6, h = 2.1) {
  const g = new THREE.Group();
  const front = new THREE.MeshStandardMaterial({ map: wallTexture(seed, 3, false), emissiveMap: wallTexture(seed, 3, true), emissive: "#ffffff", emissiveIntensity: 1.5, roughness: 0.8 });
  const side = new THREE.MeshStandardMaterial({ map: wallTexture(seed, 1, false), emissiveMap: wallTexture(seed, 1, true), emissive: "#ffffff", emissiveIntensity: 1.25, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, front, front, front, front]);
  body.position.y = h / 2;
  g.add(body);
  // štít
  const rh = w * 0.52;
  const gable = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rh)]);
  const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }), std(["#a65b28", "#8f4a20", "#b56a33"][seed % 3]));
  gm.position.set(0, h, -d / 2);
  g.add(gm);
  const heart = new THREE.Mesh(new THREE.CircleGeometry(w * 0.1, 20), new THREE.MeshStandardMaterial({ color: "#ffd27a", emissive: "#ffae3b", emissiveIntensity: 1.1 }));
  heart.position.set(0, h + rh * 0.36, d / 2 + 0.02);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.11, 0.05, 8, 24), icing);
  ring.position.copy(heart.position);
  g.add(heart, ring);
  // střecha s polevou, která přetéká přes okraj
  const len = Math.hypot(w / 2, rh) + 0.42, ang = Math.atan2(rh, w / 2);
  for (const s of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len, 0.24, d + 0.7), snowMat);
    roof.position.set(s * (w / 4 + 0.12), h + rh / 2 - 0.02, 0);
    roof.rotation.z = -s * ang;
    g.add(roof);
    const ex = s * (w / 2 + 0.3), ey = h - 0.32;
    for (let i = 0; i < 7; i++) {
      const drip = new THREE.Mesh(new THREE.SphereGeometry(0.2 + ((i * 7 + seed) % 3) * 0.035, 12, 10), snowMat);
      drip.position.set(ex, ey - ((i * 5 + seed) % 3) * 0.05, -d / 2 - 0.22 + (i / 6) * (d + 0.44));
      drip.scale.y = 1.2;
      g.add(drip);
    }
    for (let i = 0; i < 6; i++) {
      const k = i / 5;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), [candyMat("#d7263d"), candyMat("#2fae72"), candyMat("#ffc24b")][i % 3]);
      bead.position.set(s * (w / 2 + 0.22) * (1 - k), h - 0.2 + (rh + 0.3) * k, d / 2 + 0.4);
      g.add(bead);
    }
  }
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.5), std("#7d3d1a"));
  ch.position.set(w * 0.26, h + rh * 0.86, -d * 0.18);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), snowMat);
  cap.position.set(w * 0.26, h + rh * 0.86 + 0.58, -d * 0.18);
  cap.scale.y = 0.55;
  g.add(ch, cap);
  return g;
}

const candies = new Map<string, THREE.MeshStandardMaterial>();
const candyMat = (c: string) => {
  if (!candies.has(c)) candies.set(c, std(c, { roughness: 0.25, emissive: c, emissiveIntensity: 0.25 }));
  return candies.get(c)!;
};

/** Smrky jako jedna instancovaná síť. */
export function forest(spots: { x: number; y: number; z: number; s: number }[]) {
  const g = new THREE.Group();
  const layers = [[1.25, 1.5, 0.9], [0.98, 1.3, 1.75], [0.68, 1.1, 2.5]];
  const green = std("#1d5a4c", { flatShading: true }), trunk = std("#4a2c17");
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach((p, i) => {
      q.setFromAxisAngle(up, i * 1.7);
      m.compose(new THREE.Vector3(p.x, p.y + y * p.s, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
      im.setMatrixAt(i, m);
    });
    im.frustumCulled = false;
    g.add(im);
  };
  add(new THREE.CylinderGeometry(0.16, 0.2, 0.6, 7), trunk, 0.1);
  for (const [r, h, y] of layers) {
    add(new THREE.ConeGeometry(r, h, 9), green, y);
    add(new THREE.ConeGeometry(r * 0.66, h * 0.56, 9), snowMat, y + h * 0.25);
  }
  return g;
}

export function christmasTree() {
  const g = new THREE.Group();
  const green = std("#0f5a40", { flatShading: true });
  const colors = ["#ff5a4d", "#ffc24b", "#6fd0ff", "#ff8fd0", "#8cf0a8"];
  const bulbs: { m: THREE.MeshStandardMaterial; p: number }[] = colors.map((c, i) => ({ m: new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.3 }), p: i * 1.25 }));
  const bg = new THREE.SphereGeometry(0.15, 10, 8);
  [[2.5, 2.7, 1.8], [2.05, 2.4, 3.3], [1.55, 2.1, 4.7], [1.05, 1.8, 6]].forEach(([r, h, y], k) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 14), green);
    cone.position.y = y;
    g.add(cone);
    const n = 13 - k * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.4;
      const b = new THREE.Mesh(bg, bulbs[(i + k) % 5].m);
      b.position.set(Math.cos(a) * r * 0.93, y - h * 0.4 + Math.sin(i * 2.1) * 0.12, Math.sin(a) * r * 0.93);
      g.add(b);
    }
  });
  const star = new THREE.Mesh(starGeometry(), new THREE.MeshStandardMaterial({ color: "#ffc93c", emissive: "#ff9d1a", emissiveIntensity: 0.9 }));
  star.scale.setScalar(0.55);
  star.position.y = 7.5;
  star.add(glow("#ffb938", 8, 0.55));
  g.add(star);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 1, 10), std("#4a2c17"));
  trunk.position.y = 0.3;
  g.add(trunk);
  return { group: g, animate: (t: number) => bulbs.forEach((b) => (b.m.emissiveIntensity = 0.75 + 0.55 * Math.sin(t * 2.2 + b.p))) };
}

export function snowman() {
  const g = new THREE.Group();
  [[0.75, 0.6], [0.54, 1.6], [0.38, 2.35]].forEach(([r, y]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), snowMat); m.position.y = y; g.add(m); });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 8), std("#ff8a2b"));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 2.35, 0.55);
  g.add(nose);
  for (const [x, y] of [[-0.14, 2.47], [0.14, 2.47], [0, 1.75], [0, 1.5]]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), std("#17202a")); e.position.set(x, y, y > 2 ? 0.34 : 0.53); g.add(e); }
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.11, 8, 20), std("#d7263d"));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 2.03;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 20), std("#1c2733"));
  brim.position.y = 2.65;
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.5, 20), std("#1c2733"));
  hat.position.y = 2.9;
  g.add(scarf, brim, hat);
  return g;
}

/** Stupeň na bednu: perník s polevou. */
export function pedestal(h: number, label: string) {
  const g = new THREE.Group();
  const face = canvas(256, 256, (c) => {
    c.fillStyle = "#9c5424"; c.fillRect(0, 0, 256, 256);
    c.fillStyle = "#fff7ea"; c.font = '150px "Titan One","Arial Black",sans-serif'; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(label, 128, 138);
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, h + 1, 40), std("#9c5424"));
  body.position.y = h / 2 - 0.5;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.92, 0.24, 40), icing);
  top.position.y = h;
  g.add(body, top);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2, s = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), icing);
    s.position.set(Math.cos(a) * 1.83, h - 0.12 - ((i * 5) % 3) * 0.07, Math.sin(a) * 1.83);
    s.scale.y = 1.25;
    g.add(s);
  }
  {
    const plate = new THREE.Mesh(new THREE.CircleGeometry(Math.min(0.62, h * 0.3), 32), new THREE.MeshStandardMaterial({ map: face, roughness: 0.7, emissive: "#ffffff", emissiveMap: face, emissiveIntensity: 0.25 }));
    plate.position.set(0, h * 0.27 + 0.05, 1.96);
    g.add(plate);
  }
  return g;
}

export { icing, snowMat, std, canvas };
