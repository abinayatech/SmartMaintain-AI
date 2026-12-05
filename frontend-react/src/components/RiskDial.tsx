import type { Risk } from "../api";
import { RISK_COLOR, RISK_LABEL, fmtPct } from "../lib";

// Three equal zones: 0-watch, watch-alert, alert-100%. The needle position is
// piecewise-linear so the narrow low band stays readable.
function position(p: number, watch: number, alert: number): number {
  if (p < watch) return (p / watch) / 3;
  if (p < alert) return 1 / 3 + ((p - watch) / (alert - watch)) / 3;
  return 2 / 3 + ((p - alert) / (1 - alert)) / 3;
}

const CX = 130, CY = 125, R = 100;
const pt = (t: number, r: number) => {
  const a = Math.PI * (1 - t);
  return { x: CX + r * Math.cos(a), y: CY - r * Math.sin(a) };
};
const arc = (t0: number, t1: number) => {
  const a = pt(t0, R), b = pt(t1, R);
  return `M ${a.x} ${a.y} A ${R} ${R} 0 0 1 ${b.x} ${b.y}`;
};

export default function RiskDial({
  probability, level, watch, alert,
}: { probability: number; level: Risk; watch: number; alert: number }) {
  const needle = pt(position(probability, watch, alert), R - 14);
  const tick1 = pt(1 / 3, R + 14), tick2 = pt(2 / 3, R + 14);
  return (
    <figure className="mx-auto w-full max-w-[300px]">
      <svg
        viewBox="0 0 260 170"
        role="img"
        aria-label={`Failure probability ${fmtPct(probability)}, ${RISK_LABEL[level]}`}
      >
        {(["low", "medium", "high"] as Risk[]).map((r, i) => (
          <path key={r} d={arc(i / 3 + 0.004, (i + 1) / 3 - 0.004)} fill="none"
            stroke={RISK_COLOR[r]} strokeWidth={r === level ? 20 : 12} strokeLinecap="butt"
            opacity={r === level ? 1 : 0.45} />
        ))}
        <text x={tick1.x} y={tick1.y} fontSize="11" textAnchor="middle" fill="#5B6B82">{Math.round(watch * 100)}%</text>
        <text x={tick2.x} y={tick2.y} fontSize="11" textAnchor="middle" fill="#5B6B82">{Math.round(alert * 100)}%</text>
        <line x1={CX} y1={CY} x2={needle.x} y2={needle.y} stroke="#16233B" strokeWidth="3" strokeLinecap="round" />
        <circle cx={CX} cy={CY} r="7" fill="#16233B" />
        <text x={CX} y={CY + 34} fontSize="30" fontWeight="600" textAnchor="middle" fill="#16233B"
          style={{ fontFamily: '"Barlow Semi Condensed", sans-serif' }}>
          {fmtPct(probability)}
        </text>
      </svg>
      <figcaption className="-mt-1 text-center text-sm font-semibold" style={{ color: RISK_COLOR[level] }}>
        {RISK_LABEL[level]}
      </figcaption>
    </figure>
  );
}
