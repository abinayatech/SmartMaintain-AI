import { useState } from "react";
import { uploadFleet, fleetTemplateUrl } from "../newApi";

const BAND_COLOR: Record<string, string> = { High: "#c0392b", Medium: "#d98a1f", Low: "#1e8e5a" };

export default function Fleet() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(file?: File) {
    if (!file) return;
    setBusy(true); setError("");
    try { setData(await uploadFleet(file)); }
    catch (e: any) { setError(e.message); setData(null); }
    finally { setBusy(false); }
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Fleet ranking</h1>
        <p className="text-sm text-slate-500">
          Upload a CSV with one row per machine. The riskiest machines come first.{" "}
          <a className="underline" href={fleetTemplateUrl}>Download the template</a>
        </p>
      </header>

      <input
        type="file" accept=".csv"
        onChange={(e) => onFile(e.target.files?.[0])}
        className="block text-sm"
      />
      {busy && <p className="text-sm text-slate-500">Scoring machines…</p>}
      {error && <p className="text-sm text-red-700">{error}</p>}

      {data && (
        <>
          <p className="text-sm">
            {data.summary.High} high, {data.summary.Medium} medium, {data.summary.Low} low
          </p>
          <div className="overflow-x-auto bg-white border border-slate-200 rounded-lg">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr><th className="p-2">Rank</th><th className="p-2">Machine</th><th className="p-2">Probability</th><th className="p-2">Risk</th></tr>
              </thead>
              <tbody>
                {data.machines.map((m: any) => (
                  <tr key={m.rank} className="border-t border-slate-100">
                    <td className="p-2">{m.rank}</td>
                    <td className="p-2">{m.machine}</td>
                    <td className="p-2">{(m.probability * 100).toFixed(1)}%</td>
                    <td className="p-2 font-medium" style={{ color: BAND_COLOR[m.risk] }}>{m.risk}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
