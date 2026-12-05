import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, type Risk } from "../api";
import { Empty, ErrorBox, Loading, PageHeader } from "../components/ui";
import { RISK_COLOR, RISK_LABEL, fmtPct, useAsync } from "../lib";

const RISKS: Risk[] = ["high", "medium", "low"];

export default function Dashboard() {
  const stats = useAsync(() => api.stats(), []);
  const info = useAsync(() => api.modelInfo(), []);

  if (stats.loading) return <Loading what="dashboard" />;
  if (stats.error || !stats.data) return <ErrorBox message={stats.error ?? "No data."} />;
  const s = stats.data;

  const m = info.data?.metrics;
  const split = RISKS.map((r) => ({ name: RISK_LABEL[r], key: r, value: s.by_risk[r] })).filter((d) => d.value > 0);
  const daily = s.daily.map((d) => ({ ...d, label: d.date.slice(5) }));
  const drivers = s.top_drivers.map((d) => ({ name: d.feature.replace(/ \[.*\]/, ""), count: d.count }));
  const types = Object.entries(s.failure_types);

  return (
    <>
      <PageHeader title="Dashboard">
        Predictions saved from this app, and how much to trust the model behind them.
      </PageHeader>

      {s.total === 0 ? (
        <Empty title="No predictions yet" to="/predict" cta="Run your first prediction">
          Charts appear here as you predict. Every prediction is saved to your history.
        </Empty>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ["Total predictions", String(s.total), "#16233B"],
              ["High risk", String(s.by_risk.high), RISK_COLOR.high],
              ["Medium risk", String(s.by_risk.medium), RISK_COLOR.medium],
              ["Average probability", s.average_probability === null ? "–" : fmtPct(s.average_probability), "#16233B"],
            ].map(([label, value, color]) => (
              <div key={label} className="panel p-4">
                <dt className="text-sm text-steel">{label}</dt>
                <dd className="mt-1 font-display text-3xl font-semibold" style={{ color }}>{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
            <section className="panel p-5">
              <h2 className="text-lg">Predictions per day, last 14 days</h2>
              <div className="mt-3 h-64" role="img" aria-label="Stacked bar chart of daily predictions by risk level">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={daily} margin={{ left: -16, right: 8 }}>
                    <CartesianGrid stroke="#CBD2DA" vertical={false} />
                    <XAxis dataKey="label" interval={1} tick={{ fontSize: 12, fill: "#5B6B82" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#5B6B82" }} />
                    <Tooltip cursor={{ fill: "#E8EBEE" }} />
                    <Legend />
                    <Bar dataKey="low" name="Low" stackId="a" fill={RISK_COLOR.low} />
                    <Bar dataKey="medium" name="Medium" stackId="a" fill={RISK_COLOR.medium} />
                    <Bar dataKey="high" name="High" stackId="a" fill={RISK_COLOR.high} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel p-5">
              <h2 className="text-lg">Risk split</h2>
              <div className="mt-3 h-64" role="img" aria-label="Donut chart of predictions by risk level">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={split} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
                      {split.map((d) => <Cell key={d.key} fill={RISK_COLOR[d.key]} />)}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel p-5">
              <h2 className="text-lg">Main driver in medium and high risk cases</h2>
              {drivers.length === 0 ? (
                <p className="mt-3 text-sm text-steel">No medium or high risk predictions yet.</p>
              ) : (
                <div className="mt-3 h-52" role="img" aria-label="Bar chart of the top SHAP driver in risky predictions">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={drivers} layout="vertical" margin={{ left: 20, right: 16 }}>
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#5B6B82" }} />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 13, fill: "#16233B" }} />
                      <Tooltip cursor={{ fill: "#E8EBEE" }} />
                      <Bar dataKey="count" name="Cases" fill="#16233B" radius={[0, 2, 2, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="panel p-5">
              <h2 className="text-lg">Likely failure types</h2>
              {types.length === 0 ? (
                <p className="mt-3 text-sm text-steel">None predicted yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-line text-sm">
                  {types.map(([t, c]) => (
                    <li key={t} className="flex justify-between py-2"><span>{t}</span><span className="font-medium">{c}</span></li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      <section className="panel mt-6 p-5">
        <h2 className="text-lg">How reliable is the model?</h2>
        {!m ? (
          <p className="mt-2 text-sm text-steel">
            {info.error ?? "Metrics need data/predictive_maintenance.csv next to the backend. Add it to see them here."}
          </p>
        ) : (
          <>
            <p className="mt-1 max-w-3xl text-sm text-steel">
              Recomputed from the saved model on {m.test_rows.toLocaleString()} held-out records, of which {m.test_failures} are real
              failures. ROC-AUC {m.roc_auc.toFixed(3)}. The alert level was lowered from 0.50 to {info.data!.alert_threshold.toFixed(2)} to miss fewer failures.
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="border-b border-line text-steel">
                  <tr>{["Alert level", "Failures caught", "Failures missed", "False alarms", "Precision"].map((h) => (
                    <th key={h} scope="col" className="py-2 pr-4 font-medium">{h}</th>))}</tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[m.default_threshold, m.alert_threshold].map((t) => (
                    <tr key={t.threshold}>
                      <td className="py-2 pr-4 font-medium">{t.threshold.toFixed(2)}{t.threshold === info.data!.alert_threshold && " (used here)"}</td>
                      <td className="py-2 pr-4">{t.caught_failures} of {m.test_failures} ({Math.round(t.recall * 100)}%)</td>
                      <td className="py-2 pr-4">{t.missed_failures}</td>
                      <td className="py-2 pr-4">{t.false_alarms}</td>
                      <td className="py-2 pr-4">{Math.round(t.precision * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </>
  );
}
