import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login, register } from "../auth";

export default function Login() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      if (mode === "in") await login(email, password);
      else await register(name, email, password);
      nav("/", { replace: true });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const input = "mt-1 w-full border border-slate-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-700";

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      <aside className="hidden md:flex flex-col justify-between bg-[#0f1b33] text-white p-10">
        <div>
          <p className="text-xl font-semibold">SmartMaintain AI</p>
          <p className="text-sm text-slate-300">Machine failure prediction</p>
        </div>
        <div className="space-y-3 max-w-sm">
          <h2 className="text-3xl font-semibold leading-tight">Know which machine needs attention before it stops.</h2>
          <p className="text-slate-300 text-sm">
            Predict failures, see why the model decided, and get a maintenance plan with costs.
          </p>
        </div>
        <p className="text-xs text-slate-400"></p>
      </aside>

      <main className="flex items-center justify-center p-6 bg-slate-50">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h1 className="text-2xl font-semibold">{mode === "in" ? "Sign in" : "Create your account"}</h1>

          {mode === "up" && (
            <label className="block text-sm">Name
              <input className={input} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            </label>
          )}
          <label className="block text-sm">Email
            <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </label>
          <label className="block text-sm">Password
            <input
              className={input} type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={mode === "up" ? 8 : undefined} required
            />
          </label>
          {mode === "up" && <p className="text-xs text-slate-500">At least 8 characters.</p>}

          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

          <button disabled={busy} className="w-full bg-[#0f1b33] text-white rounded px-3 py-2 text-sm disabled:opacity-60">
            {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
          </button>

          <p className="text-sm text-slate-600">
            {mode === "in" ? "New here?" : "Already have an account?"}{" "}
            <button type="button" className="underline" onClick={() => { setMode(mode === "in" ? "up" : "in"); setError(""); }}>
              {mode === "in" ? "Create an account" : "Sign in"}
            </button>
          </p>

          {mode === "in" && (
            <div className="border border-slate-200 bg-white rounded p-3 text-xs text-slate-600 space-y-1">
              <p className="font-medium text-slate-700">Demo accounts (password Demo@1234)</p>
              <p><button type="button" className="underline" onClick={() => { setEmail("engineer@demo.com"); setPassword("Demo@1234"); }}>engineer@demo.com</button>Admin</p>
            
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
