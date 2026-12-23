"use client";

async function draw(file: Blob, size: (w: number, h: number) => { w: number; h: number; sx: number; sy: number; sw: number; sh: number }, quality: number): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bmp) throw new Error("Tenhle obrázek prohlížeč neumí otevřít. Zkuste JPG nebo PNG.");
  const s = size(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = s.w;
  c.height = s.h;
  c.getContext("2d")!.drawImage(bmp, s.sx, s.sy, s.sw, s.sh, 0, 0, s.w, s.h);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Fotku se nepodařilo zmenšit."))), "image/jpeg", quality));
}

/** Fotky z mobilu mívají i 10 MB, na plátno stačí 1600 px. */
export const shrink = (file: File) => draw(file, (w, h) => {
  const k = Math.min(1, 1600 / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k), sx: 0, sy: 0, sw: w, sh: h };
}, 0.85);

/** Čtvercový výřez pro fotku týmu. Na výšku se ořezává spíš zdola, obličeje bývají nahoře. */
export const square = (file: File) => draw(file, (w, h) => {
  const s = Math.min(w, h);
  return { w: 560, h: 560, sx: (w - s) / 2, sy: (h - s) * 0.35, sw: s, sh: s };
}, 0.82);

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = no;
  i.src = src;
});

/** Obrázek s výsledkem týmu do rodinného chatu. */
export async function resultCard(o: { title: string; team: string; members: string; place: string; points: string; lines: string[]; image: string }): Promise<File> {
  await Promise.all([document.fonts.load('80px "Titan One"', "Řž"), document.fonts.load('600 40px "Baloo 2 Variable"', "Řž")]).catch(() => {});
  const c = document.createElement("canvas"), W = (c.width = 1080), H = (c.height = 1350), g = c.getContext("2d")!;
  g.fillStyle = "#0c1c42";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#ffc53d";
  g.lineWidth = 12;
  g.strokeRect(30, 30, W - 60, H - 60);
  g.textAlign = "center";
  const text = (t: string, y: number, size: number, color: string, font: string) => {
    g.fillStyle = color;
    let s = size;
    do g.font = font.replace("%", String(s)); while (g.measureText(t).width > W - 160 && (s -= 2) > 20);
    g.fillText(t, W / 2, y);
  };
  const big = '400 %px "Titan One"', body = '600 %px "Baloo 2 Variable"';
  text(o.title, 140, 60, "#fff7ea", big);
  const img = await load(o.image).catch(() => null);
  if (img) {
    g.save();
    g.beginPath();
    g.roundRect(W / 2 - 240, 190, 480, 480, 40);
    g.clip();
    g.drawImage(img, W / 2 - 240, 190, 480, 480);
    g.restore();
  }
  text(o.team, 775, 84, "#ffffff", big);
  text(o.members, 835, 36, "#bcd6ff", body);
  text(o.place, 960, 110, "#ffc53d", big);
  text(o.points, 1030, 54, "#ffffff", big);
  o.lines.forEach((l, i) => text(l, 1120 + i * 56, 38, "#bcd6ff", body));
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.9));
  if (!blob) throw new Error("Obrázek se nepodařilo vyrobit.");
  return new File([blob], "kviz-u-kolibu.jpg", { type: "image/jpeg" });
}
