import { COLORS } from "@/lib/teams";

/** Loďka ze skořápky ořechu. Svíčka má barvu týmu, plamínek hoří podle `lit`. */
export function Boat({ color, lit = true, star = false }: { color: number; lit?: boolean; star?: boolean }) {
  const wax = COLORS[color % COLORS.length];
  return (
    <svg className={`boat${lit ? " lit" : ""}`} viewBox="0 0 120 134" aria-hidden="true">
      {lit && <circle className="glow" cx="60" cy="30" r="29" fill="#FFC24B" opacity=".22" />}
      {star && <path transform="translate(0 -20)" d="M60 -4l4.4 9.2 10 1.3-7.3 7 1.8 10L60 18.700l-8.900 4.800 1.800-10-7.300-7 10-1.300z" fill="#FFE9A8" />}
      <ellipse cx="60" cy="87" rx="51" ry="10" fill="#3E230F" />
      <rect x="52" y="44" width="16" height="46" rx="3" fill={wax} />
      <path d="M52 48q3 13 6 3 3 9 6 1 2 5 4-2v-4q-8-5-16 0z" fill="#fff" opacity=".35" />
      <path d="M60 45v-7" stroke="#1b1208" strokeWidth="2" strokeLinecap="round" />
      {lit && (
        <g className="flame">
          <path d="M60 14c8 11 9 15 9 19a9 9 0 0 1-18 0c0-4 1-8 9-19z" fill="#FF9A2E" />
          <path d="M60 23c4 6 5 9 5 11a5 5 0 0 1-10 0c0-2 1-5 5-11z" fill="#FFF0B8" />
        </g>
      )}
      <path d="M9 87c4 28 24 42 51 42s47-14 51-42c-14 7-33 9-51 9S23 94 9 87z" fill="#A66B3C" />
      <path d="M21 100c6 5 9 13 18 22M40 101c0 8 6 15 8 26M60 102c-3 9 3 16 0 26M80 101c0 8-6 14-8 25M99 100c-6 6-9 13-18 21" stroke="#6B3F1D" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M9 87c14 7 33 9 51 9s37-2 51-9" stroke="#D79A63" strokeWidth="3.500" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Časomíra jako vodorovná svíčka, která odhořívá. */
export function CandleTimer({ left, total }: { left: number; total: number }) {
  const pct = Math.max(0, Math.min(1, left / Math.max(1, total)));
  const s = Math.ceil(left);
  return (
    <div className={`candle${left <= 10 ? " low" : ""}${left <= 0 ? " out" : ""}`} role="timer" aria-label={`Zbývá ${s} sekund`}>
      <div className="candle-track">
        <div className="candle-wax" style={{ width: `${pct * 100}%` }}>
          {left > 0 && <i className="candle-flame" />}
        </div>
      </div>
      <span className="candle-num">{left > 0 ? (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : s) : "Čas"}</span>
    </div>
  );
}
