export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function lev(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function near(a: string, b: string): boolean {
  if (a === b) return true;
  // čísla a krátká slova musí sedět přesně
  if (/^\d+$/.test(b.replace(/ /g, "")) || b.length < 5) return false;
  return lev(a, b) <= (b.length >= 9 ? 2 : 1);
}

/** Uzná odpověď bez ohledu na diakritiku, velikost písmen, drobné překlepy a slova navíc ("je to Norsko"). */
export function textMatches(value: string, accepted: string[]): boolean {
  const v = norm(value);
  if (!v) return false;
  const words = v.split(" ");
  return accepted.some((raw) => {
    const a = norm(raw);
    if (!a) return false;
    if (near(v, a) || near(v.replace(/ /g, ""), a.replace(/ /g, ""))) return true;
    const n = a.split(" ").length;
    // víc než tři slova navíc už může být výčet tipů, to ať posoudí moderátor
    if (words.length > n + 3) return false;
    for (let i = 0; i + n <= words.length; i++) {
      if (near(words.slice(i, i + n).join(" "), a)) return true;
    }
    return false;
  });
}

export function parseNumber(s: string): number | null {
  const c = s.replace(/[\s\u00a0]/g, "").replace(",", ".").replace(/[^\d.\-]/g, "");
  if (!/\d/.test(c)) return null;
  const n = Number(c);
  return Number.isFinite(n) ? n : null;
}
