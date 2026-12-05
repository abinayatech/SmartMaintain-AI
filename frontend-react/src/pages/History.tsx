import { useState } from "react";
import { Link } from "react-router-dom";
import { api, type HistoryItem } from "../api";
import { Empty, ErrorBox, Loading, PageHeader, RiskBadge } from "../components/ui";
import { fmtDate, fmtPct, useAsync } from "../lib";

function toCsv(items: HistoryItem[]): string {
  const head = ["id", "date", "machine", "type", "air_K", "process_K", "rpm", "torque_Nm", "tool_wear_min", "probability", "risk", "failure_type"];
  const rows = items.map((i) => [
    i.id, i.created_at, `"${i.machine_id.replace(/"/g, '""')}"`, i.machine_type,
    i.readings["Air temperature [K]"], i.readings["Process temperature [K]"], i.readings["Rotational speed [rpm]"],
    i.readings["Torque [Nm]"], i.readings["Tool wear [min]"], i.failure_probability, i.risk_level, i.failure_type ?? "",
  ].join(","));
  return [head.join(","), ...rows].join("\n");
}

export default function History() {
  const [risk, setRisk] = useState("");
  const [q, setQ] = useState("");
  const [version, setVersion] = useState(0);
  const { data, error, loading } = useAsync(() => api.history(risk, q), [risk, q, version]);

  const items = data?.items ?? [];

  async function remove(id: number) {
    await api.remove(id);
    setVersion((v) => v + 1);
  }
  async function clear() {
    if (window.confirm("Delete all saved predictions? This cannot be undone.")) {
      await api.clear();
      setVersion((v) => v + 1);
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([toCsv(items)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "prediction_history.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <PageHeader title="Prediction history">Every prediction is saved with its readings, risk band and date.</PageHeader>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="risk">Risk</label>
          <select id="risk" className="field !w-40" value={risk} onChange={(e) => setRisk(e.target.value)}>
            <option value="">All</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="q">Machine name</label>
          <input id="q" className="field !w-56" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="ml-auto flex gap-2">
          <button className="btn-ghost" onClick={download} disabled={items.length === 0}>Download CSV</button>
          <button className="btn-ghost" onClick={clear} disabled={items.length === 0}>Clear all</button>
        </div>
      </div>

      {loading && !data ? <Loading what="history" /> : error ? <ErrorBox message={error} /> : items.length === 0 ? (
        risk || q ? <p className="panel p-6 text-steel">No predictions match these filters.</p> : (
          <Empty title="No predictions saved yet" to="/predict" cta="Run a prediction">
            Predictions you run appear here so you can compare machines over time.
          </Empty>
        )
      ) : (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-line text-steel">
              <tr>
                {["Date", "Machine", "Readings", "Probability", "Risk", "Failure type", ""].map((h) => (
                  <th key={h} scope="col" className="px-3 py-2.5 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((i) => (
                <tr key={i.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2.5">{fmtDate(i.created_at)}</td>
                  <td className="px-3 py-2.5"><span className="font-medium">{i.machine_id}</span><br /><span className="text-steel">Type {i.machine_type}</span></td>
                  <td className="px-3 py-2.5 text-steel">
                    Air {i.readings["Air temperature [K]"]} K · Proc {i.readings["Process temperature [K]"]} K<br />
                    {i.readings["Rotational speed [rpm]"]} rpm · {i.readings["Torque [Nm]"]} Nm · wear {i.readings["Tool wear [min]"]} min
                  </td>
                  <td className="px-3 py-2.5 font-medium">{fmtPct(i.failure_probability)}</td>
                  <td className="px-3 py-2.5"><RiskBadge level={i.risk_level} /></td>
                  <td className="px-3 py-2.5">{i.failure_type ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    <Link to={`/explain/${i.id}`} className="font-medium underline">Why</Link>
                    <span className="mx-2 text-line">|</span>
                    <Link to={`/suggestions/${i.id}`} className="font-medium underline">Actions</Link>
                    <span className="mx-2 text-line">|</span>
                    <button className="font-medium text-high underline" onClick={() => remove(i.id)} aria-label={`Delete prediction ${i.id}`}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
