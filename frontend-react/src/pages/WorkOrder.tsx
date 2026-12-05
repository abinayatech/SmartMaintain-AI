import { useState } from "react";
import { createWorkOrder } from "../newApi";

const INIT = { machine: "Furnace A", type: "M", air_temp: 302.5, process_temp: 311, rpm: 1320, torque: 47.9, tool_wear: 95 };

export default function WorkOrder() {
  const [form, setForm] = useState<any>(INIT);
  const [order, setOrder] = useState<any>(null);
  const [error, setError] = useState("");

  const set = (k: string, v: string) => setForm({ ...form, [k]: k === "machine" || k === "type" ? v : Number(v) });

  async function create() {
    try { setOrder(await createWorkOrder(form)); setError(""); }
    catch (e: any) { setError(e.message); }
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <header className="print:hidden">
        <h1 className="text-2xl font-semibold">Work orders</h1>
        <p className="text-sm text-slate-500">Turn a machine's readings into a maintenance task with a cost comparison.</p>
      </header>

      <section className="print:hidden grid grid-cols-2 md:grid-cols-4 gap-3 bg-white border border-slate-200 rounded-lg p-4">
        {Object.keys(INIT).map((k) => (
          <label key={k} className="text-sm">
            {k.replace("_", " ")}
            <input
              className="mt-1 w-full border border-slate-300 rounded px-2 py-1"
              value={form[k]} onChange={(e) => set(k, e.target.value)}
            />
          </label>
        ))}
        <button onClick={create} className="col-span-2 md:col-span-4 bg-slate-900 text-white rounded px-3 py-2 text-sm">
          Create work order
        </button>
      </section>
      {error && <p className="text-sm text-red-700">{error}</p>}

      {order && (
        <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-xl font-semibold">Work order: {order.machine}</h2>
              <p className="text-sm text-slate-500">Created {order.created}. Due {order.due}.</p>
            </div>
            <span className="text-sm font-medium border border-slate-300 rounded px-2 py-1">{order.priority}</span>
          </div>
          <p className="text-sm">Failure probability {(order.probability * 100).toFixed(1)}% ({order.risk} risk).</p>
          <div>
            <h3 className="font-medium mb-1">Tasks</h3>
            <ul className="list-disc pl-5 text-sm space-y-1">
              {order.tasks.map((t: string, i: number) => <li key={i}>{t}</li>)}
            </ul>
          </div>
          <div className="text-sm border-t border-slate-100 pt-3">
            <h3 className="font-medium mb-1">Cost comparison (assumed figures)</h3>
            <p>Expected loss if ignored: {order.cost.expected_loss_if_ignored}</p>
            <p>Planned maintenance: {order.cost.maintenance_cost}</p>
            <p className="font-medium">
              {order.cost.recommend_maintenance
                ? `Maintenance is worth it. Estimated saving: ${order.cost.net_saving}.`
                : "Maintenance costs more than the expected loss. Monitor instead."}
            </p>
          </div>
          <button onClick={() => window.print()} className="print:hidden border border-slate-300 rounded px-3 py-1 text-sm">
            Print work order
          </button>
        </article>
      )}
    </div>
  );
}
