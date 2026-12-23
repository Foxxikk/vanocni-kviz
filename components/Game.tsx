import { COLORS } from "@/lib/teams";

/** Písmeno možnosti. Na televizi i na telefonu má stejnou barvu. */
export const Letter = ({ i }: { i: number }) => <i className={`letter l${i % 6}`}>{"ABCDEF"[i]}</i>;

/** Loďka vyrenderovaná ze stejného modelu, který pluje na plátně. */
export function BoatPic({ color, emoji, lit = true, className = "" }: { color: number; emoji?: string; lit?: boolean; className?: string }) {
  return (
    <span className={`boatpic ${className}`} aria-hidden="true">
      <img src={`/art/lodka-${color % COLORS.length}${lit ? "" : "-tma"}.webp`} alt="" width={560} height={560} />
      {emoji && <i>{emoji}</i>}
    </span>
  );
}

/** Kulatá časomíra. */
export function Ring({ left, total, size = "" }: { left: number; total: number; size?: string }) {
  const s = Math.ceil(left), pct = Math.max(0, Math.min(1, left / Math.max(1, total)));
  const tone = left <= 5 ? "hot" : left <= 12 ? "warm" : "";
  return (
    <div className={`ring ${tone} ${size}`} role="timer" aria-label={`Zbývá ${s} sekund`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="47" className="ring-bg" />
        <circle cx="50" cy="50" r="39" className="ring-track" />
        <circle cx="50" cy="50" r="39" className="ring-bar" pathLength="100" strokeDasharray={`${pct * 100} 100`} transform="rotate(-90 50 50)" />
      </svg>
      <b className={s >= 100 ? "long" : ""}>{s >= 100 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : s}</b>
    </div>
  );
}

/** Mapa večera: kola jako perníčky na cestě. */
export function Path({ path, at, done }: { path: string[]; at: number; done: boolean }) {
  return (
    <ol className="path" aria-label="Kola večera">
      {path.map((p, i) => (
        <li key={p + i} className={i < at || (done && i === at) ? "past" : i === at ? "now" : ""} aria-current={i === at ? "step" : undefined}>
          <i>{i < at || (done && i === at) ? "✓" : i + 1}</i>
          <span>{p}</span>
        </li>
      ))}
    </ol>
  );
}
