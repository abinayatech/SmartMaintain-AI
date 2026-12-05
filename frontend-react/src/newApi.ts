// API helpers for the three new features.
// Set VITE_API_URL in .env if your Flask server is not on port 5000.
const API = (import.meta as any).env?.VITE_API_URL ?? "http://127.0.0.1:5000";

export type Readings = {
  type: string;
  air_temp: number;
  process_temp: number;
  rpm: number;
  torque: number;
  tool_wear: number;
};

async function handle(res: Response) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Request failed");
  return body;
}

export const whatIf = (r: Readings, sweep?: string) =>
  fetch(`${API}/api/whatif`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...r, sweep }),
  }).then(handle);

export const uploadFleet = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return fetch(`${API}/api/fleet`, { method: "POST", body: form }).then(handle);
};

export const fleetTemplateUrl = `${API}/api/fleet/template`;

export const createWorkOrder = (body: Readings & { machine: string }) =>
  fetch(`${API}/api/workorders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(handle);
