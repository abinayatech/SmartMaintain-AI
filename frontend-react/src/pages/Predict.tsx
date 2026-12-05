import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type PredictionResult, type Readings } from "../api";
import RiskDial from "../components/RiskDial";
import { PageHeader } from "../components/ui";
import { fmtPct, useAsync } from "../lib";

type NumKey = "Air temperature [K]" | "Process temperature [K]" | "Rotational speed [rpm]" | "Torque [Nm]" | "Tool wear [min]";

// Training-data ranges (from the dataset). Values outside them are still accepted by the API
// but the model is extrapolating, so the form warns.
const FIELDS: { key: NumKey; label: string; unit: string; min: number; max: number; step: number }[] = [
  { key: "Air temperature [K]", label: "Air temperature", unit: "K", min: 295.3, max: 304.5, step: 0.1 },
  { key: "Process temperature [K]", label: "Process temperature", unit: "K", min: 305.7, max: 313.8, step: 0.1 },
  { key: "Rotational speed [rpm]", label: "Rotational speed", unit: "rpm", min: 1168, max: 2886, step: 1 },
  { key: "Torque [Nm]", label: "Torque", unit: "Nm", min: 3.8, max: 76.6, step: 0.1 },
  { key: "Tool wear [min]", label: "Tool wear", unit: "min", min: 0, max: 253, step: 1 },
];

type Form = Record<NumKey, string> & { type: "L" | "M" | "H"; machine: string };

const BASE: Form = {
  machine: "", type: "M", "Air temperature [K]": "300", "Process temperature [K]": "310",
  "Rotational speed [rpm]": "1500", "Torque [Nm]": "40", "Tool wear [min]": "50",
};

// Inputs only. The result for each is always computed by the real model.
const PRESETS: { name: string; patch: Partial<Form> }[] = [
  { name: "Normal run", patch: {} },
  { name: "Heavy load", patch: { type: "L", "Rotational speed [rpm]": "1300", "Torque [Nm]": "68", "Tool wear [min]": "120" } },
  { name: "Worn tool", patch: { type: "L", "Rotational speed [rpm]": "1450", "Torque [Nm]": "48", "Tool wear [min]": "235" } },
  { name: "Heat build-up", patch: { "Air temperature [K]": "303.5", "Process temperature [K]": "311.5", "Rotational speed [rpm]": "1320", "Torque [Nm]": "47" } },
];

export default function Predict() {
  const [form, setForm] = useState<Form>(BASE);
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const info = useAsync(() => api.modelInfo(), []);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload: Readings = {
        "Machine ID": form.machine, Type: form.type,
        "Air temperature [K]": Number(form["Air temperature [K]"]),
        "Process temperature [K]": Number(form["Process temperature [K]"]),
        "Rotational speed [rpm]": Number(form["Rotational speed [rpm]"]),
        "Torque [Nm]": Number(form["Torque [Nm]"]),
        "Tool wear [min]": Number(form["Tool wear [min]"]),
      };
      setResult(await api.predict(payload));
    } catch (err) {
      setResult(null);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const recall = info.data?.metrics?.alert_threshold.recall;

  return (
    <>
      <PageHeader title="Machine prediction">
        Enter the current readings for one machine. The model returns a failure probability and a risk band,
        and the result is saved to your prediction history.
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <form onSubmit={submit} className="panel p-5">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-sm text-steel">Example readings:</span>
            {PRESETS.map((p) => (
              <button key={p.name} type="button" className="btn-ghost !px-3 !py-1"
                onClick={() => setForm({ ...BASE, machine: form.machine, ...p.patch })}>
                {p.name}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="machine">Machine name or ID <span className="font-normal text-steel">(optional)</span></label>
              <input id="machine" className="field" maxLength={40} placeholder="e.g. Lathe 3"
                value={form.machine} onChange={(e) => set("machine", e.target.value)} />
            </div>
            <fieldset>
              <legend className="label">Machine type</legend>
              <div className="flex gap-2">
                {(["L", "M", "H"] as const).map((t) => (
                  <label key={t} className={`flex-1 cursor-pointer rounded border px-3 py-2 text-center text-base font-medium ${
                    form.type === t ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
                    <input type="radio" name="type" className="sr-only" checked={form.type === t} onChange={() => set("type", t)} />
                    {t === "L" ? "Low" : t === "M" ? "Medium" : "High"}
                  </label>
                ))}
              </div>
            </fieldset>

            {FIELDS.map((f) => {
              const n = Number(form[f.key]);
              const out = form[f.key] !== "" && (n < f.min || n > f.max);
              return (
                <div key={f.key}>
                  <label className="label" htmlFor={f.key}>{f.label} ({f.unit})</label>
                  <input id={f.key} className="field" type="number" required step={f.step}
                    value={form[f.key]} onChange={(e) => set(f.key, e.target.value)} aria-describedby={`${f.key}-hint`} />
                  <p id={`${f.key}-hint`} className={`mt-1 text-xs ${out ? "font-medium text-high" : "text-steel"}`}>
                    {out ? `Outside the training range (${f.min}–${f.max}). Results are less reliable.` : `Training range ${f.min}–${f.max} ${f.unit}`}
                  </p>
                </div>
              );
            })}
          </div>

          <button className="btn-primary mt-6 w-full sm:w-auto" disabled={busy}>
            {busy ? "Predicting…" : "Predict failure risk"}
          </button>
          {error && <p className="mt-4 rounded border border-high p-3 text-sm text-high" role="alert">{error}</p>}
        </form>

        <section className="panel p-5" aria-live="polite">
          {!result ? (
            <div className="py-10 text-center text-steel">
              <p className="font-display text-xl text-ink">No prediction yet</p>
              <p className="mt-1 text-sm">Pick an example or enter readings, then choose Predict failure risk.</p>
            </div>
          ) : (
            <>
              <RiskDial probability={result.failure_probability} level={result.risk_level}
                watch={result.thresholds.watch} alert={result.thresholds.alert} />
              <p className="mt-4 text-center text-sm">{result.suggestions.headline}</p>

              {result.failure_predicted && result.failure_type && (
                <p className="mt-4 rounded border border-line bg-white p-3 text-sm">
                  <span className="font-semibold">Likely failure type: {result.failure_type}</span>
                  {result.failure_type_probability !== null && ` (model confidence ${fmtPct(result.failure_type_probability)})`}.
                  This is a secondary model trained on very few examples, so treat it as a hint.
                </p>
              )}
              {result.warnings.map((w) => (
                <p key={w} className="mt-3 rounded border border-med p-3 text-sm">{w}</p>
              ))}

              <div className="mt-5 flex flex-wrap gap-2">
                <Link to={`/explain/${result.id}`} className="btn-primary">Why this result</Link>
                <Link to={`/suggestions/${result.id}`} className="btn-ghost">Suggested actions</Link>
              </div>
              {recall !== undefined && (
                <p className="mt-4 text-xs text-steel">
                  On held-out test data this alert level caught about {Math.round(recall * 100)}% of real failures,
                  so a low result is not a guarantee.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}
