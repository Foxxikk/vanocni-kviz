import { COLORS } from "@/lib/teams";

/** Čtyři odpovědi mají na televizi i na telefonu stejnou barvu a stejný tvar. */
const SHAPES = [
  <path key="s" d="M12 1.800l3.050 6.400 7 .9-5.150 4.850 1.300 6.950L12 17.500l-6.200 3.400 1.300-6.950L1.950 9.100l7-.9z" />,
  <path key="b" d="M12 1.500a2 2 0 0 1 2 2v.5c3 .9 5 3.600 5 7 0 4.200 1 5.500 2.200 6.500.5.4.2 1.200-.5 1.200H3.300c-.7 0-1-.8-.5-1.200C4 16.500 5 15.200 5 11c0-3.400 2-6.100 5-7v-.5a2 2 0 0 1 2-2zM9.200 20h5.600a2.800 2.800 0 0 1-5.600 0z" />,
  <path key="f" fill="none" stroke="currentColor" strokeWidth="2.300" strokeLinecap="round" d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M9.500 3.800L12 6.200l2.500-2.400M9.500 20.200l2.500-2.400 2.500 2.400M3.500 10.700l3.400-.8-.9-3.400M20.500 13.300l-3.400.8.9 3.400M20.500 10.700l-3.400-.8.900-3.400M3.500 13.300l3.400.8-.9 3.400" />,
  <path key="t" d="M12 1.500l5.200 6.300h-2.500l4.300 5.200h-2.800l4.300 5.300h-7V22h-3v-3.700h-7L7.800 13H5l4.300-5.200H6.800z" />,
  <circle key="c" cx="12" cy="12" r="9.500" />,
  <path key="h" d="M12 21.500C4 15.500 1.500 12 1.500 8.200A5.700 5.700 0 0 1 12 5.200a5.700 5.700 0 0 1 10.500 3c0 3.800-2.500 7.300-10.500 13.300z" />,
];
export const Shape = ({ i }: { i: number }) => <svg className="shape" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{SHAPES[i % SHAPES.length]}</svg>;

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
