export const API_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:5000";

export type Risk = "low" | "medium" | "high";

export interface Readings {
  Type: "L" | "M" | "H";
  "Air temperature [K]": number;
  "Process temperature [K]": number;
  "Rotational speed [rpm]": number;
  "Torque [Nm]": number;
  "Tool wear [min]": number;
  "Machine ID": string;
}

export interface Factor {
  feature: string;
  label: string;
  value: string;
  contribution: number;
  direction: "raises" | "lowers" | "neutral";
  text: string;
}

export interface Check {
  id: string;
  title: string;
  severity: "critical" | "warning";
  reason: string;
  actions: string[];
}

export interface PredictionResult {
  id: number;
  failure_predicted: boolean;
  failure_probability: number;
  failure_type: string | null;
  failure_type_probability: number | null;
  message: string;
  risk_level: Risk;
  thresholds: { alert: number; watch: number };
  inputs: Readings;
  warnings: string[];
  explanation: {
    method: string;
    base_value: number;
    base_probability: number;
    raw_score: number;
    factors: Factor[];
  };
  suggestions: {
    headline: string;
    general_actions: string[];
    checks: Check[];
    model_top_drivers: string[];
    disagreement_note: string | null;
    disclaimer: string;
    derived: { temp_gap_k: number; power_w: number; strain_minnm: number; strain_limit_minnm: number };
  };
}

export interface HistoryItem {
  id: number;
  created_at: string;
  machine_id: string;
  machine_type: string;
  readings: Record<string, number>;
  failure_probability: number;
  risk_level: Risk;
  failure_predicted: boolean;
  failure_type: string | null;
}

export interface StoredPrediction extends HistoryItem {
  result: PredictionResult;
}

export interface Stats {
  total: number;
  by_risk: Record<Risk, number>;
  average_probability: number | null;
  failure_types: Record<string, number>;
  daily: { date: string; low: number; medium: number; high: number }[];
  top_drivers: { feature: string; count: number }[];
}

interface ThresholdMetrics {
  threshold: number;
  recall: number;
  precision: number;
  f1_macro: number;
  missed_failures: number;
  false_alarms: number;
  caught_failures: number;
}

export interface ModelInfo {
  model: string;
  alert_threshold: number;
  watch_threshold: number;
  metrics: {
    test_rows: number;
    test_failures: number;
    roc_auc: number;
    default_threshold: ThresholdMetrics;
    alert_threshold: ThresholdMetrics;
  } | null;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new Error(
      `Cannot reach the API at ${API_URL}. Start it with "python backend/app.py" and try again.`,
    );
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Request failed (${res.status}).`);
  return body as T;
}

export const api = {
  predict: (r: Readings) =>
    request<PredictionResult>("/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(r),
    }),
  stats: () => request<Stats>("/stats"),
  modelInfo: () => request<ModelInfo>("/model-info"),
  history: (risk: string, q: string) => {
    const p = new URLSearchParams();
    if (risk) p.set("risk", risk);
    if (q) p.set("q", q);
    return request<{ items: HistoryItem[] }>(`/history?${p.toString()}`);
  },
  one: (id?: string) => request<StoredPrediction>(`/history/${id ?? "latest"}`),
  remove: (id: number) => request<{ deleted: number }>(`/history/${id}`, { method: "DELETE" }),
  clear: () => request<{ deleted: number }>("/history", { method: "DELETE" }),
};
