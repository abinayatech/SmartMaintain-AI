import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { Empty, ErrorBox, Loading, PageHeader, RiskBadge } from "../components/ui";
import { fmtDate, fmtPct, useAsync } from "../lib";

export default function Suggestions() {
  const { id } = useParams();
  const { data, error, loading } = useAsync(() => api.one(id), [id]);

  if (loading) return <Loading what="suggestions" />;
  if (error?.includes("No such prediction")) {
    return (
      <>
        <PageHeader title="Maintenance suggestions" />
        <Empty title="No suggestions yet" to="/predict" cta="Run a prediction">
          Suggestions are based on a prediction’s readings. Run one to see them here.
        </Empty>
      </>
    );
  }
  if (error || !data) return <ErrorBox message={error ?? "No data."} />;

  const r = data.result;
  const s = r.suggestions;
  const d = s.derived;

  return (
    <>
      <PageHeader title="Maintenance suggestions">
        Possible actions for <strong>{data.machine_id}</strong>, based on its readings and the model’s prediction.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-steel">
        <RiskBadge level={r.risk_level} />
        <span>{fmtPct(r.failure_probability)} failure probability</span>
        <span>{fmtDate(data.created_at)}</span>
        <Link to={`/explain/${data.id}`} className="font-semibold text-ink underline">See why</Link>
      </div>

      <section className="panel p-5">
        <p className="text-lg font-medium">{s.headline}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {s.general_actions.map((a) => <li key={a}>{a}</li>)}
        </ul>
        {s.disagreement_note && (
          <p className="mt-4 rounded border border-med p-3 text-sm">{s.disagreement_note}</p>
        )}
      </section>

      <h2 className="mb-3 mt-8 text-xl">Conditions found in the readings</h2>
      {s.checks.length === 0 ? (
        <p className="panel p-5 text-sm text-steel">None of the documented failure conditions are triggered by these readings.</p>
      ) : (
        <div className="space-y-4">
          {s.checks.map((c) => (
            <article key={c.id} className="panel border-l-4 p-5"
              style={{ borderLeftColor: c.severity === "critical" ? "#C23B22" : "#D9961A" }}>
              <h3 className="text-lg">{c.title}</h3>
              <p className="mt-1 text-sm">{c.reason}</p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                {c.actions.map((a) => <li key={a}>{a}</li>)}
              </ul>
            </article>
          ))}
        </div>
      )}

      <section className="panel mt-8 p-5">
        <h2 className="text-lg">Calculated from these readings</h2>
        <dl className="mt-3 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
          <div><dt className="text-steel">Process minus air temperature</dt><dd className="font-medium">{d.temp_gap_k} K</dd></div>
          <div><dt className="text-steel">Power (torque × speed)</dt><dd className="font-medium">{Math.round(d.power_w)} W <span className="font-normal text-steel">(normal 3 500–9 000)</span></dd></div>
          <div><dt className="text-steel">Tool wear × torque</dt><dd className="font-medium">{Math.round(d.strain_minnm)} min·Nm <span className="font-normal text-steel">(limit {d.strain_limit_minnm})</span></dd></div>
        </dl>
      </section>

      <p className="mt-6 max-w-2xl text-sm text-steel">
        {s.disclaimer} The conditions come from the failure rules documented for the AI4I 2020 dataset, which is
        simulated data, so confirm any finding with a physical inspection.
      </p>
    </>
  );
}
