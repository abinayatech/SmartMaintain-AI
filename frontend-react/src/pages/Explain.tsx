import { Link, useParams } from "react-router-dom";
import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { Empty, ErrorBox, Loading, PageHeader, RiskBadge } from "../components/ui";
import { fmtDate, fmtPct, useAsync } from "../lib";

export default function Explain() {
  const { id } = useParams();
  const { data, error, loading } = useAsync(() => api.one(id), [id]);

  if (loading) return <Loading what="explanation" />;
  if (error?.includes("No such prediction")) {
    return (
      <>
        <PageHeader title="Explainable AI" />
        <Empty title="Nothing to explain yet" to="/predict" cta="Run a prediction">
          Run a prediction first. This page then shows which readings pushed the risk up or down.
        </Empty>
      </>
    );
  }
  if (error || !data) return <ErrorBox message={error ?? "No data."} />;

  const r = data.result;
  const ex = r.explanation;
  const chart = ex.factors.map((f) => ({ name: f.label, value: f.contribution, direction: f.direction }));
  const rising = ex.factors.filter((f) => f.direction === "raises");

  return (
    <>
      <PageHeader title="Explainable AI">
        Why the model gave <strong>{data.machine_id}</strong> a failure probability of {fmtPct(r.failure_probability)}.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-steel">
        <RiskBadge level={r.risk_level} />
        <span>{fmtDate(data.created_at)}</span>
        <Link to={`/suggestions/${data.id}`} className="font-semibold text-ink underline">See suggested actions</Link>
      </div>

      <section className="panel p-5">
        <h2 className="text-xl">What pushed the risk up or down</h2>
        <p className="mt-1 max-w-2xl text-sm text-steel">
          Each bar is one input. Red bars raise the failure risk and green bars lower it, measured with SHAP
          (in log-odds). Starting from the average machine, the bars add up to this machine’s score.
        </p>
        <div className="mt-4 h-[320px]" role="img"
          aria-label={`Bar chart of factor influence. Largest: ${ex.factors[0].label}, ${ex.factors[0].direction} risk.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} layout="vertical" margin={{ left: 20, right: 24, top: 8, bottom: 8 }}>
              <XAxis type="number" tick={{ fontSize: 12, fill: "#5B6B82" }} />
              <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 13, fill: "#16233B" }} />
              <ReferenceLine x={0} stroke="#16233B" />
              <Tooltip formatter={(v: number) => [v.toFixed(2), "Influence"]} cursor={{ fill: "#E8EBEE" }} />
              <Bar dataKey="value" radius={[2, 2, 2, 2]}>
                {chart.map((c) => (
                  <Cell key={c.name} fill={c.direction === "raises" ? "#C23B22" : c.direction === "lowers" ? "#1E8A6E" : "#9AA6B6"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-sm">
          The average machine scores {fmtPct(ex.base_probability)}. {rising.length > 0
            ? `Here the main upward pressure comes from ${rising.slice(0, 2).map((f) => f.label.toLowerCase()).join(" and ")}.`
            : "No input pushes the risk up noticeably."}
        </p>
      </section>

      <section className="panel mt-6 p-5">
        <h2 className="text-xl">In plain words</h2>
        <ul className="mt-3 divide-y divide-line">
          {ex.factors.map((f) => (
            <li key={f.feature} className="flex items-start gap-3 py-2.5">
              <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: f.direction === "raises" ? "#C23B22" : f.direction === "lowers" ? "#1E8A6E" : "#9AA6B6" }} aria-hidden />
              <span className="text-sm">{f.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-6 max-w-2xl text-sm text-steel">
        Limits: air and process temperature move together (correlation 0.88), as do speed and torque (−0.88), so SHAP can
        split credit between each pair. The explanation describes the model’s behaviour, not proven physical causes.
      </p>
    </>
  );
}
