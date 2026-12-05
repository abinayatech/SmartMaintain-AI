import { useEffect, useState } from "react";
import { whatIf, type Readings } from "../newApi";

const FIELDS: { key: keyof Omit<Readings, "type">; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: "air_temp", label: "Air temperature", min: 295, max: 305, step: 0.1, unit: "K" },
  { key: "process_temp", label: "Process temperature", min: 305, max: 315, step: 0.1, unit: "K" },
  { key: "rpm", label: "Rotational speed", min: 1100, max: 2900, step: 10, unit: "rpm" },
  { key: "torque", label: "Torque", min: 3, max: 76, step: 0.1, unit: "Nm" },
  { key: "tool_wear", label: "Tool wear", min: 0, max: 250, step: 1, unit: "min" },
];

const START: Readings = { type: "M", air_temp: 300, process_temp: 310, rpm: 1500, torque: 40, tool_wear: 100 };

const BAND_COLOR: Record<string, string> = { High: "#c0392b", Medium: "#d98a1f", Low: "#1e8e5a" };

export default function WhatIf() {
  const [r, setR] = useState<Readings>(START);
  const [sweepField, setSweepField] = useState<string>("torque");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");

  // Ask the server again 250 ms after the last slider move.
  useEffect(() => {
    const t = setTimeout(() => {
      whatIf(r, sweepField)
        .then((d) => { setResult(d); setError(""); })
        .catch((e) => setError(e.message));
    }, 250);
    return () => clearTimeout(t);
  }, [r, sweepField]);

  const pct = result ? Math.round(result.probability * 1000) / 10 : 0;
  const pts: { x: number; y: number }[] = result?.sweep?.points ?? [];
  const f = FIELDS.find((x) => x.key === sweepField)!;
  const W = 480, H = 160, P = 24;
  const sx = (x: number) => P + ((x - f.min) / (f.max - f.min)) * (W - 2 * P);
  const sy = (y: number) => H - P - y * (H - 2 * P);
  const line = pts.map((p, i) => `${i ? "L" : "M"}${sx(p.x)},${sy(p.y)}`).join(" ");
  const current = r[sweepField as keyof Readings] as number;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">What-if simulator</h1>
        <p className="text-sm text-slate-500">Move a reading and see how the failure risk changes.</p>
      </header>

      <div className="grid md:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          <label className="block text-sm">
            Machine type
            <select
              className="mt-1 w-full border border-slate-300 rounded px-2 py-1"
              value={r.type}
              onChange={(e) => setR({ ...r, type: e.target.value })}
            >
              <option value="L">L (low quality)</option>
              <option value="M">M (medium quality)</option>
              <option value="H">H (high quality)</option>
            </select>
          </label>
          {FIELDS.map((x) => (
            <label key={x.key} className="block text-sm">
              <span className="flex justify-between">
                <span>{x.label}</span>
                <span className="font-medium">{r[x.key]} {x.unit}</span>
              </span>
              <input
                type="range" className="w-full" min={x.min} max={x.max} step={x.step}
                value={r[x.key]}
                onChange={(e) => setR({ ...r, [x.key]: Number(e.target.value) })}
              />
            </label>
          ))}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          {error && <p className="text-sm text-red-700">{error}</p>}
          {result && (
            <>
              <div>
                <p className="text-sm text-slate-500">Failure probability</p>
                <p className="text-4xl font-semibold" style={{ color: BAND_COLOR[result.risk] }}>{pct}%</p>
                <p className="text-sm">{result.risk} risk</p>
              </div>
              <div>
                <label className="text-sm">
                  Show how risk changes with{" "}
                  <select className="border border-slate-300 rounded px-1" value={sweepField} onChange={(e) => setSweepField(e.target.value)}>
                    {FIELDS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
                  </select>
                </label>
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full mt-2" role="img" aria-label="Risk against the chosen reading">
                  <line x1={P} y1={H - P} x2={W - P} y2={H - P} stroke="#cbd5e1" />
                  <line x1={P} y1={P} x2={P} y2={H - P} stroke="#cbd5e1" />
                  <path d={line} fill="none" stroke="#1e293b" strokeWidth={2} />
                  <line x1={sx(current)} y1={P} x2={sx(current)} y2={H - P} stroke={BAND_COLOR[result.risk]} strokeDasharray="4 3" />
                  <text x={P} y={H - 6} fontSize="10" fill="#64748b">{f.min}</text>
                  <text x={W - P} y={H - 6} fontSize="10" fill="#64748b" textAnchor="end">{f.max} {f.unit}</text>
                  <text x={P + 4} y={P + 4} fontSize="10" fill="#64748b">100%</text>
                </svg>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
