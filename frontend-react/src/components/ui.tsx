import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Risk } from "../api";
import { RISK_COLOR, RISK_LABEL } from "../lib";

export function RiskBadge({ level }: { level: Risk }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 text-xs font-semibold"
      style={{ color: RISK_COLOR[level], borderColor: RISK_COLOR[level] }}>
      <span className="h-2 w-2 rounded-full" style={{ background: RISK_COLOR[level] }} aria-hidden />
      {RISK_LABEL[level]}
    </span>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-3xl">{title}</h1>
      {children && <p className="mt-1 max-w-2xl text-steel">{children}</p>}
    </header>
  );
}

export function Loading({ what }: { what: string }) {
  return <p className="text-steel" role="status">Loading {what}…</p>;
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="panel border-high p-4" role="alert">
      <p className="font-semibold text-high">Could not load data</p>
      <p className="mt-1 text-sm">{message}</p>
    </div>
  );
}

export function Empty({ title, children, to, cta }: { title: string; children: ReactNode; to: string; cta: string }) {
  return (
    <div className="panel p-8 text-center">
      <h2 className="text-xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-steel">{children}</p>
      <Link to={to} className="btn-primary mt-5">{cta}</Link>
    </div>
  );
}
