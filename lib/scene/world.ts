import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { type Boat, candyCane, canvas, christmasTree, forest, gingerbreadHouse, glow, makeBoat, pedestal, snowman, snowMat, starGeometry, std } from "./models";

export type Shot = "village" | "lobby" | "harbor" | "race" | "podium";

export interface BoatSpec {
  id: string;
  color: string;
  emoji: string;
  crew: number;
  lit: boolean;
  /** zvýšení čísla nechá loďku vyskočit */
  hop: number;
  mood: "calm" | "happy" | "sad";
  star?: boolean;
  /** 0..1 poloha v závodě */
  progress?: number;
  /** pořadí dráhy v závodě */
  lane?: number;
  /** místo na bedně */
  place?: number;
}

const MAXB = 12;
const noise = /* glsl */ `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.3+vn(p*4.1+3.3)*.2;}`;

const HORIZON = new THREE.Color("#2b4a86");
const FOG = new THREE.Color("#1d3a70");

/** Výška terénu. Uprostřed jezero, dokola břeh, vzadu kopce. */
function height(x: number, z: number) {
  const d = Math.hypot(x / 21, (z - 2) / 14.5);
  const shore = THREE.MathUtils.smoothstep(d, 0.94, 1.25);
  const back = Math.max(0, -z - 24) * 0.16 + Math.max(0, Math.abs(x) - 24) * 0.18;
  const n = Math.sin(x * 0.31 + z * 0.17) * 0.35 + Math.sin(x * 0.13 - z * 0.29) * 0.5;
  return -1.6 + shore * (2.5 + n * 0.55 + back);
}

export class World {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 260);
  private look = new THREE.Vector3(0, 3, -6);
  private aimPos = new THREE.Vector3(0, 5, 20);
  private aimLook = new THREE.Vector3(0, 3, -6);
  private boats = new Map<string, { b: Boat; spec: BoatSpec; target: THREE.Vector3; yaw: number; scale: number; hopT: number; hop: number; sadness: number }>();
  private shot: Shot = "village";
  private water: Reflector;
  private skyMat: THREE.ShaderMaterial;
  private snow: THREE.Points;
  private tree: ReturnType<typeof christmasTree>;
  private podium = new THREE.Group();
  private course = new THREE.Group();
  private bursts: { p: THREE.Points; v: Float32Array; life: number; max: number; g: number }[] = [];
  private raf = 0;
  private last = 0;
  private time = 0;
  private slow = 0;
  private ratio: number;
  private firstShot = true;
  private fireworksOn = false;
  private nextFire = 0;
  private w = 1;
  private h = 1;
  /** popisky týmů jsou obyčejné HTML, scéna jim jen určuje polohu */
  labels = new Map<string, HTMLElement>();
  onFireworks: (() => void) | null = null;

  constructor(el: HTMLCanvasElement, private still = false) {
    this.r = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: still });
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = 1.02;
    this.ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.scene.fog = new THREE.Fog(FOG, 30, 95);

    this.scene.add(new THREE.HemisphereLight("#7fa6ff", "#4a3560", 0.95));
    const moon = new THREE.DirectionalLight("#b9d0ff", 1.25);
    moon.position.set(-14, 18, 12);
    const warm = new THREE.DirectionalLight("#ffb267", 0.95);
    warm.position.set(10, 5, 14);
    const town = new THREE.PointLight("#ff9d3c", 60, 40, 1.35);
    town.position.set(0, 3.2, -10.5);
    this.scene.add(moon, warm, town);

    this.skyMat = this.buildSky();
    this.buildLand();
    this.tree = christmasTree();
    this.buildVillage();
    this.water = this.buildWater();
    this.snow = this.buildSnow();
    this.buildCourse();
    this.scene.add(this.podium);
    this.resize();
  }

  private buildSky() {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { t: { value: 0 }, horizon: { value: HORIZON } },
      vertexShader: "varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float t;uniform vec3 horizon;varying vec3 d;${noise}
        void main(){vec3 n=normalize(d);float y=clamp(n.y,0.,1.);
        vec3 c=mix(horizon,vec3(.016,.035,.12),pow(y,.42)*1.05);
        c+=vec3(.95,.42,.2)*exp(-y*15.)*.2*(.6+.4*cos(atan(n.x,-n.z)*1.));
        vec2 g=n.xz/(n.y+.35)*46.;vec2 id=floor(g);float s=h21(id);vec2 o=fract(g)-.5-(vec2(h21(id+3.),h21(id+9.))-.5)*.6;
        float tw=.6+.4*sin(t*2.+s*40.);c+=vec3(.85,.92,1.)*smoothstep(.09,.0,length(o))*step(.86,s)*tw*smoothstep(.05,.3,y)*1.3;
        float ax=atan(n.x,-n.z);float band=.32+.09*sin(ax*2.4+t*.05)+.05*sin(ax*5.-t*.08);
        float a=exp(-pow((y-band)*7.5,2.))*fbm(vec2(ax*7.+t*.04,t*.07))*smoothstep(0.,.25,y);
        a+=.6*exp(-pow((y-band-.12)*9.,2.))*fbm(vec2(ax*11.-t*.05,4.+t*.05));
        c+=mix(vec3(.05,.75,.5),vec3(.4,.25,.9),smoothstep(.25,.55,y))*a*.62;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 40, 24), m);
    this.scene.add(dome);
    const tex = canvas(256, 256, (c) => {
      const g = c.createRadialGradient(108, 104, 10, 128, 128, 124);
      g.addColorStop(0, "#fffdf2"); g.addColorStop(0.8, "#ffeec2"); g.addColorStop(1, "#f3d493");
      c.fillStyle = g; c.beginPath(); c.arc(128, 128, 122, 0, 7); c.fill();
      c.fillStyle = "rgba(205,170,110,.28)";
      for (const [x, y, r] of [[90, 90, 24], [160, 76, 14], [148, 150, 30], [80, 160, 16], [184, 128, 12], [118, 196, 14]]) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    });
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false, transparent: true, depthWrite: false, toneMapped: false }));
    moon.position.set(46, 44, -118);
    moon.scale.setScalar(17);
    const halo = glow("#ffe6ae", 74, 0.5);
    halo.position.copy(moon.position);
    this.scene.add(halo, moon);
    return m;
  }

  private buildLand() {
    const g = new THREE.PlaneGeometry(170, 130, 150, 115);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -18);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    this.scene.add(new THREE.Mesh(g, std("#c3d4f6", { roughness: 0.95 })));

    // hory: skála a nad ní čepice sněhu s roztřepeným okrajem
    for (const [z, hgt, rock, foot, snowy, seed, w] of [[-96, 40, "#2a4480", "#2b4a86", "#a9c1ee", 1.3, 0.085], [-76, 23, "#30508e", "#2f5594", "#c9dafa", 4.1, 0.13]] as const) {
      const pos: number[] = [], col: number[] = [], idx: number[] = [];
      const N = 220, cr = new THREE.Color(rock), cf = new THREE.Color(foot), cs = new THREE.Color(snowy), dim = cs.clone().multiplyScalar(0.74), dr = cr.clone().multiplyScalar(0.88);
      const tri = (v: number) => Math.abs(((v % 2) + 2) % 2 - 1);
      const ridge = (x: number) => hgt * (0.3 + 0.52 * tri(x * w * 0.36 + seed) ** 1.25 + 0.13 * tri(x * w * 1.7 + seed * 3) + 0.05 * tri(x * w * 5.3 + seed));
      for (let k = 0; k <= N; k++) {
        const x = (k / N - 0.5) * 280, y = ridge(x), left = ridge(x + 0.8) > y;
        const cap = Math.max(0, y - hgt * 0.42) * 0.62 + (k % 2) * 1.6 * (y / hgt);
        const line = y - (y > hgt * 0.42 ? cap : 0);
        for (const [yy, c] of [[-4, cf], [line, left ? cr : dr], [line, left ? cs : dim], [y, left ? cs : dim]] as const) { pos.push(x, yy, z); col.push(c.r, c.g, c.b); }
        if (k < N) for (const m of [0, 2]) { const a = k * 4 + m; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
      }
      const m = new THREE.BufferGeometry();
      m.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      m.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      m.setIndex(idx);
      this.scene.add(new THREE.Mesh(m, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })));
    }

    const spots: { x: number; y: number; z: number; s: number }[] = [];
    let s = 11;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 420 && spots.length < 190; i++) {
      const x = (rnd() - 0.5) * 120, z = -52 + rnd() * 62, y = height(x, z);
      if (y < 0.55 || (Math.abs(x) < 17 && z > -23 && z < -8) || (z > 4 && Math.abs(x) < 25)) continue;
      spots.push({ x, y: y - 0.25, z, s: 1 + rnd() * 1.1 });
    }
    this.scene.add(forest(spots));
  }

  private buildVillage() {
    const put = (o: THREE.Object3D, x: number, z: number, ry = 0, s = 1) => {
      o.position.set(x, height(x, z) - 0.1, z);
      o.rotation.y = ry;
      o.scale.setScalar(s);
      this.scene.add(o);
    };
    put(this.tree.group, 0.6, -17.5, 0, 1.05);
    ([[-5.2, -15.6, 0.3, 1.1, 0], [5.9, -15.9, -0.28, 1.12, 1], [-10.6, -14.6, 0.5, 0.95, 2], [11.2, -14.4, -0.55, 1, 0], [-15.4, -12.4, 0.8, 0.85, 1], [16, -12, -0.85, 0.88, 2], [-3.4, -21.5, 0.1, 1, 2], [8.6, -21, -0.2, 1.05, 0], [-9.6, -20.4, 0.25, 1, 1]] as const)
      .forEach(([x, z, r, k, seed]) => put(gingerbreadHouse(seed, 3 + (seed % 2) * 0.4), x, z, r, k));
    // kostelík
    const church = new THREE.Group();
    church.add(gingerbreadHouse(1, 2.8, 3.6, 2.4));
    const tower = gingerbreadHouse(4, 1.7, 1.7, 5.2);
    tower.position.set(0, 0, 1.6);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.35, 2.8, 4), snowMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, 7, 1.6);
    const st = new THREE.Mesh(starGeometry(), std("#ffd75e", { emissive: "#ffb51f", emissiveIntensity: 1.2 }));
    st.scale.setScalar(0.32);
    st.position.set(0, 8.7, 1.6);
    church.add(tower, spire, st);
    put(church, -14.5, -21.5, 0.35, 1);
    put(snowman(), 3, -12.6, -0.15, 0.85);
    ([[-2.4, -12.7, 0], [8.7, -12.6, 0.2], [-8, -12.4, -0.2], [13.4, -11.2, 0.4], [-13, -10.9, -0.4]] as const).forEach(([x, z, r]) => put(candyCane(2.4), x, z, r));

    // světelný řetěz podél břehu
    const cols = ["#ff5a4d", "#ffc24b", "#6fd0ff", "#ff8fd0", "#8cf0a8"].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9 }));
    const posts = [-16, -10.6, -5.4, 0, 5.4, 10.6, 16].map((x) => new THREE.Vector3(x, 0, -11.6 - Math.cos(x / 11) * 1.2 + 1.2));
    const pm = std("#5a3418"), bg = new THREE.SphereGeometry(0.14, 8, 6);
    posts.forEach((v) => {
      const y = height(v.x, v.z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 8), pm);
      post.position.set(v.x, y + 1.4, v.z);
      v.y = y + 2.95;
      this.scene.add(post);
    });
    for (let i = 0; i < posts.length - 1; i++) {
      const a = posts[i], b = posts[i + 1], c = a.clone().lerp(b, 0.5);
      c.y -= 1.5;
      const curve = new THREE.QuadraticBezierCurve3(a, c, b);
      this.scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.022, 5), pm));
      for (let k = 1; k < 8; k++) { const l = new THREE.Mesh(bg, cols[(i * 7 + k) % 5]); l.position.copy(curve.getPoint(k / 8)); l.position.y -= 0.12; this.scene.add(l); }
    }
  }

  private buildWater() {
    const g = new THREE.PlaneGeometry(64, 48);
    const w = new Reflector(g, {
      textureWidth: 1024, textureHeight: 576, clipBias: 0.002,
      shader: {
        name: "Hladina",
        uniforms: {
          color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, t: { value: 0 },
          b: { value: Array.from({ length: MAXB }, () => new THREE.Vector4(0, 0, 0, 0)) }, fogC: { value: FOG },
        },
        vertexShader: "uniform mat4 textureMatrix;varying vec4 u;varying vec3 wp;void main(){u=textureMatrix*vec4(position,1.);wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform sampler2D tDiffuse;uniform float t;uniform vec4 b[${MAXB}];uniform vec3 fogC;varying vec4 u;varying vec3 wp;${noise}
          void main(){vec2 p=wp.xz;vec2 n=vec2(fbm(p*vec2(.32,1.05)+vec2(t*.2,t*.1)),fbm(p*vec2(.36,1.15)+vec2(-t*.15,t*.15)+9.))-.5;
          float glowSum=0.;float foam=0.;
          for(int i=0;i<${MAXB};i++){vec4 q=b[i];if(q.w<=0.)continue;vec2 d=(p-q.xy)/vec2(1.25,1.)/q.w;float l=length(d);
            float ring=sin(l*7.-t*3.4+float(i))*exp(-max(l-.9,0.)*1.5)*smoothstep(.7,1.05,l);n+=normalize(d+1e-4)*ring*.32;foam+=max(0.,ring)*.28;
            glowSum+=q.z*exp(-l*.8)*.9;}
          vec4 uv=u;uv.xy+=n*vec2(.022,.085)*uv.w;vec3 refl=texture2DProj(tDiffuse,uv).rgb;
          vec3 v=normalize(cameraPosition-wp);float fr=pow(1.-clamp(v.y,0.,1.),2.2);
          vec3 deep=mix(vec3(.012,.06,.15),vec3(.03,.16,.27),fbm(p*.25+t*.03));
          vec3 c=mix(deep,refl*vec3(.8,.88,1.),.3+.5*fr);
          c+=vec3(1.,.52,.16)*glowSum*.34*(.75+n.x*1.6);c+=vec3(.55,.75,1.)*foam*.16;
          c+=vec3(.9,.95,1.)*pow(max(0.,n.x+n.y),6.)*22.*.25;
          float fd=smoothstep(30.,95.,length(cameraPosition-wp));c=mix(c,fogC*.6,fd);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          }`,
      } as never,
    });
    w.rotation.x = -Math.PI / 2;
    w.position.set(0, 0, 0);
    this.scene.add(w);
    return w;
  }

  private buildSnow() {
    const N = 1500, pos = new Float32Array(N * 3), k = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 60; pos[i * 3 + 1] = Math.random() * 26; pos[i * 3 + 2] = -30 + Math.random() * 48; k[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("k", new THREE.BufferAttribute(k, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, px: { value: 1 } },
      vertexShader: "attribute float k;uniform float t,px;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*(.7+k*.9),26.);p.x+=sin(t*.6+k*30.)*.7;vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=px*(34.+k*46.)/-v.z;a=.35+k*.5;gl_Position=projectionMatrix*v;}",
      fragmentShader: "varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.1,d)*a);}",
    });
    const s = new THREE.Points(g, m);
    s.frustumCulled = false;
    this.scene.add(s);
    return s;
  }

  private buildCourse() {
    // cílová brána a bójky závodu
    const gate = new THREE.Group();
    const a = candyCane(6.4), b = candyCane(6.4);
    a.rotation.y = -Math.PI / 2; a.position.z = -7.4;
    b.rotation.y = Math.PI / 2; b.position.z = 4.4;
    gate.add(a, b);
    const cloth = canvas(1024, 128, (c) => {
      for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? "#d7263d" : "#fff8ea"; c.fillRect(i * 32, j * 32, 32, 32); }
    });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1), new THREE.MeshStandardMaterial({ map: cloth, side: THREE.DoubleSide, emissive: "#fff", emissiveMap: cloth, emissiveIntensity: 0.3 }));
    banner.rotation.y = Math.PI / 2;
    banner.position.set(0, 5.5, -1.5);
    const star = new THREE.Mesh(starGeometry(), std("#ffd75e", { emissive: "#ffb51f", emissiveIntensity: 1.2 }));
    star.rotation.y = -Math.PI / 5;
    star.position.set(0, 6.9, -4.6);
    star.scale.setScalar(0.8);
    star.add(glow("#ffd97a", 5, 0.5));
    gate.add(banner, star);
    gate.position.x = 8.9;
    this.course.add(gate);
    this.course.visible = false;
    this.scene.add(this.course);
  }

  setShot(shot: Shot) {
    if (shot === this.shot && !this.firstShot) return;
    this.shot = shot;
    this.course.visible = shot === "race";
    if (shot !== "podium") this.podium.clear();
    this.fireworksOn = false;
    this.place();
  }

  setFireworks(on: boolean) {
    this.fireworksOn = on;
  }

  setBoats(list: BoatSpec[]) {
    const seen = new Set(list.map((s) => s.id));
    for (const [id, x] of this.boats) if (!seen.has(id)) { this.scene.remove(x.b.root); x.b.dispose(); this.boats.delete(id); }
    for (const spec of list) {
      let x = this.boats.get(spec.id);
      if (x && (x.spec.color !== spec.color || x.spec.emoji !== spec.emoji)) { this.scene.remove(x.b.root); x.b.dispose(); x = undefined; }
      if (!x) {
        const b = makeBoat(spec.color, spec.emoji);
        b.root.position.set((Math.random() < 0.5 ? -1 : 1) * 15, 0, 3 + Math.random() * 3);
        this.scene.add(b.root);
        x = { b, spec, target: new THREE.Vector3(), yaw: 0, scale: 1, hopT: this.firstShot ? 9 : 0, hop: spec.hop, sadness: 0 };
        this.boats.set(spec.id, x);
      }
      if (spec.hop > x.hop) { x.hopT = 0; x.hop = spec.hop; }
      if (spec.lit && !x.spec.lit && this.shot === "harbor") x.hopT = 0;
      if (spec.mood === "happy" && x.spec.mood !== "happy") { x.hopT = -0.15; this.burst(x.b.root.position.clone().add(new THREE.Vector3(0, 2, 0)), spec.color, 46, 5, 1.1); }
      x.spec = spec;
      x.b.set({ lit: spec.lit, crew: spec.crew, star: !!spec.star });
    }
    this.place();
  }

  /** Rozmístí loďky a kameru podle toho, co se právě děje. */
  private place() {
    const all = [...this.boats.values()], n = all.length || 1;
    const aspect = this.w / this.h;
    const tan = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
    const wide = (d: number) => 2 * d * tan * aspect;
    if (this.shot === "village") {
      this.aimPos.set(0, 5.6, 19); this.aimLook.set(0, 3.7, -8);
      all.forEach((x, i) => { x.target.set((i - (n - 1) / 2) * Math.min(3, 17 / n), 0, 2 - (i % 2) * 2.4); x.scale = 0.9; x.yaw = 0.25; });
    } else if (this.shot === "lobby") {
      this.aimPos.set(0, 6.4, 21); this.aimLook.set(0, 1.5, -6);
      const z = 3.6, step = Math.min(4.2, (wide(21 - z) * 0.95) / n);
      all.forEach((x, i) => { const c = i - (n - 1) / 2; x.target.set(c * step, 0, z - (n > 5 ? (i % 2) * 0.7 : 0)); x.scale = Math.min(1.05, step / 2.9); x.yaw = (-c / n) * 0.5; });
    } else if (this.shot === "harbor") {
      this.aimPos.set(0, 5, 20.5); this.aimLook.set(0, 2.4, -4);
      const z = 4.2, W = wide(16.5) * 0.96, step = Math.min(3.6, W / n);
      all.forEach((x, i) => { x.target.set((i - (n - 1) / 2) * step, 0, z); x.scale = Math.min(0.8, step / 3.05); x.yaw = 0.12; });
    } else if (this.shot === "race") {
      this.aimPos.set(-0.4, 13, 20.5); this.aimLook.set(-0.4, 0.9, -1.7);
      const step = Math.min(2.1, 12.4 / n), z0 = -0.8 - (step * (n - 1)) / 2;
      all.forEach((x) => { x.target.set(-2.9 + (x.spec.progress ?? 0) * 10.8, 0, z0 + (x.spec.lane ?? 0) * step); x.scale = Math.min(0.95, step / 1.75); x.yaw = 0; });
    } else {
      this.aimPos.set(0, 5.8, 20); this.aimLook.set(0, 3.7, -2);
      const groups = new Map<number, typeof all>();
      all.forEach((x) => { const p = x.spec.place; if (p) groups.set(p, [...(groups.get(p) ?? []), x]); });
      this.podium.clear();
      const spots: Record<number, [number, number]> = { 1: [0, 3.1], 2: [-5.6, 2.1], 3: [5.6, 1.6] };
      let hidden = 0;
      all.forEach((x) => {
        const p = x.spec.place;
        if (!p || !spots[p]) { const s = hidden++ % 2 ? 1 : -1; x.target.set(s * (9 + hidden * 0.8), 0, -5 - (hidden % 3) * 1.2); x.scale = 0.72; x.yaw = -s * 0.4; return; }
        const g = groups.get(p)!, i = g.indexOf(x), [px, h] = spots[p];
        const k = 2.6 / Math.max(2.6, g.length * 1.5);
        x.target.set(px + (i - (g.length - 1) / 2) * 2.5 * k, h + 0.46 * k, 2);
        x.scale = (p === 1 ? 1.05 : 0.9) * k; x.yaw = p === 1 ? 0 : p === 2 ? 0.25 : -0.25;
      });
      for (const p of groups.keys()) { if (!spots[p]) continue; const o = pedestal(spots[p][1], String(p)); o.position.set(spots[p][0], 0, 2); this.podium.add(o); }
    }
    if (this.firstShot) {
      this.cam.position.copy(this.aimPos);
      this.look.copy(this.aimLook);
      all.forEach((x) => { x.b.root.position.copy(x.target); x.b.root.scale.setScalar(x.scale); });
      if (all.length) this.firstShot = false;
    }
  }

  burst(at: THREE.Vector3, color: string, n = 60, speed = 6, life = 1.3, grav = 6) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), v = new Float32Array(n * 3);
    const c = new THREE.Color(color), w = new THREE.Color("#fff3c4");
    for (let i = 0; i < n; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), k = speed * (0.45 + Math.random() * 0.55);
      v.set([Math.cos(a) * s * k, u * k + speed * 0.35, Math.sin(a) * s * k], i * 3);
      const q = i % 3 ? c : w;
      col.set([q.r, q.g, q.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.34, map: (glow("#fff", 1).material as THREE.SpriteMaterial).map, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    p.frustumCulled = false;
    this.scene.add(p);
    this.bursts.push({ p, v, life, max: life, g: grav });
  }

  resize() {
    const el = this.r.domElement.parentElement;
    this.w = Math.max(1, el?.clientWidth ?? innerWidth);
    this.h = Math.max(1, el?.clientHeight ?? innerHeight);
    // televize ve 4K by kreslila čtyřikrát víc bodů, než je potřeba
    const cap = Math.min(this.ratio, 2200 / this.w);
    this.r.setPixelRatio(Math.max(0.5, cap));
    this.r.setSize(this.w, this.h, false);
    this.cam.aspect = this.w / this.h;
    this.cam.updateProjectionMatrix();
    (this.snow.material as THREE.ShaderMaterial).uniforms.px.value = (this.h * cap) / 700;
    this.place();
  }

  start() {
    const loop = (ms: number) => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.25, (ms - this.last) / 1000 || 0.016);
      const real = ms - this.last;
      this.last = ms;
      this.watch(real);
      this.step(dt);
      this.r.render(this.scene, this.cam);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Slabší počítač: nejdřív uber rozlišení, potom odrazy. */
  private watch(ms: number) {
    if (document.hidden || ms > 400) return;
    this.slow = ms > 36 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow < 50) return;
    this.slow = 0;
    if (this.ratio > 0.65) {
      this.ratio *= 0.75;
      this.resize();
    } else if (this.water.visible && !this.flat) {
      this.flat = new THREE.Mesh(new THREE.PlaneGeometry(64, 48), std("#123a5e", { roughness: 0.35, metalness: 0.2 }));
      this.flat.rotation.x = -Math.PI / 2;
      this.scene.add(this.flat);
      this.water.visible = false;
    }
  }
  private flat: THREE.Mesh | null = null;

  step(dt: number) {
    const t = (this.time += dt);
    const ease = 1 - Math.exp(-dt * 1.9);
    this.cam.position.lerp(this.aimPos, ease);
    this.look.lerp(this.aimLook, ease);
    const drift = this.still ? 0 : 1;
    const c = this.cam.position.clone();
    this.cam.position.x += Math.sin(t * 0.13) * (this.shot === "village" ? 1.6 : 0.35) * drift;
    this.cam.position.y += Math.sin(t * 0.17) * 0.14 * drift;
    this.cam.lookAt(this.look);
    this.skyMat.uniforms.t.value = t;
    (this.snow.material as THREE.ShaderMaterial).uniforms.t.value = t;
    const wm = this.water.material as THREE.ShaderMaterial;
    wm.uniforms.t.value = t;
    this.tree.animate(t);

    let i = 0;
    for (const x of this.boats.values()) {
      const o = x.b.root, before = o.position.x;
      const k = 1 - Math.exp(-dt * (this.shot === "race" ? 1.15 : 2.4));
      o.position.lerp(x.target, k);
      const s = o.scale.x + (x.scale - o.scale.x) * k;
      o.scale.setScalar(s);
      x.hopT += dt;
      const h = x.hopT > 0 && x.hopT < 0.8 ? Math.sin((x.hopT / 0.8) * Math.PI) : 0;
      x.sadness += ((x.spec.mood === "sad" ? 1 : 0) - x.sadness) * Math.min(1, dt * 3);
      const ph = i * 1.7, onWater = x.target.y < 0.1;
      const wave = onWater ? 1 : 0.15;
      const hull = x.b.hull;
      hull.position.y = 0.46 + Math.sin(t * 1.5 + ph) * 0.07 * wave + h * 1.25 - x.sadness * 0.2;
      hull.rotation.z = Math.sin(t * 1.25 + ph) * 0.05 * wave + h * 0.16 - x.sadness * 0.1;
      hull.rotation.x = Math.sin(t * 1.05 + ph * 1.3) * 0.045 * wave;
      const speed = (o.position.x - before) / Math.max(dt, 0.001);
      hull.rotation.z += THREE.MathUtils.clamp(speed * 0.03, -0.1, 0.1);
      o.rotation.y += (x.yaw - o.rotation.y) * k;
      x.b.crew.forEach((m, j) => {
        const joy = x.spec.mood === "happy" ? Math.abs(Math.sin(t * 7 + j)) * 0.28 : h * 0.3;
        m.position.y = -0.16 + joy;
        m.rotation.z = Math.sin(t * (x.spec.mood === "happy" ? 9 : 2) + j * 2) * (x.spec.mood === "happy" ? 0.24 : 0.06) + x.sadness * 0.3;
      });
      x.b.animate(t + ph, dt);
      if (i < MAXB) wm.uniforms.b.value[i].set(o.position.x, o.position.z, x.b.light * s, onWater && h < 0.5 ? s : 0.0001);
      const label = this.labels.get(x.spec.id);
      if (label) {
        const race = this.shot === "race";
        const p = new THREE.Vector3(o.position.x + (race ? -1.7 * s : 0), o.position.y + (race ? 0.5 : -0.62 * s), o.position.z + (race ? 0 : 0.8 * s)).project(this.cam);
        label.style.transform = `translate(${((p.x + 1) / 2) * this.w}px, ${((1 - p.y) / 2) * this.h}px) translate(${race ? "-100%, -50%" : "-50%, 0"})`;
        label.style.setProperty("--w", `${(3 * s * this.h) / (2 * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * this.cam.position.distanceTo(o.position))}px`);
      }
      i++;
    }
    for (; i < MAXB; i++) wm.uniforms.b.value[i].w = 0;
    this.cam.position.copy(c);

    for (const b of [...this.bursts]) {
      b.life -= dt;
      const p = b.p.geometry.attributes.position as THREE.BufferAttribute, a = p.array as Float32Array;
      for (let j = 0; j < a.length; j += 3) { b.v[j + 1] -= b.g * dt; a[j] += b.v[j] * dt; a[j + 1] += b.v[j + 1] * dt; a[j + 2] += b.v[j + 2] * dt; }
      p.needsUpdate = true;
      (b.p.material as THREE.PointsMaterial).opacity = Math.max(0, b.life / b.max);
      if (b.life <= 0) { this.scene.remove(b.p); b.p.geometry.dispose(); (b.p.material as THREE.Material).dispose(); this.bursts.splice(this.bursts.indexOf(b), 1); }
    }
    if (this.fireworksOn && t > this.nextFire) {
      this.nextFire = t + 0.5 + Math.random() * 0.8;
      this.burst(new THREE.Vector3((Math.random() - 0.5) * 34, 13 + Math.random() * 7, -20 - Math.random() * 10), ["#ff6a5c", "#ffd15c", "#7fd8ff", "#ff9adb", "#9df5b4"][Math.floor(Math.random() * 5)], 150, 9, 1.9, 4);
      this.onFireworks?.();
    }
  }

  /** Jeden snímek na vyžádání, používá se při výrobě obrázků pro telefony. */
  snapshot(seconds = 4) {
    for (let i = 0; i < seconds * 30; i++) this.step(1 / 30);
    this.r.render(this.scene, this.cam);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    for (const x of this.boats.values()) x.b.dispose();
    this.r.dispose();
  }
}
