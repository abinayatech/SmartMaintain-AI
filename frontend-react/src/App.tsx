import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Predict from "./pages/Predict";
import Explain from "./pages/Explain";
import Suggestions from "./pages/Suggestions";
import History from "./pages/History";
import WhatIf from "./pages/WhatIf";
import Fleet from "./pages/Fleet";
import WorkOrder from "./pages/WorkOrder";
import Login from "./pages/Login";
import ProtectedRoute from "./components/ProtectedRoute";
import { getUser, logout } from "./auth";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/predict", label: "Machine prediction" },
  { to: "/explain", label: "Explainable AI" },
  { to: "/suggestions", label: "Maintenance suggestions" },
  { to: "/history", label: "Prediction history" },
  { to: "/whatif", label: "What-if simulator" },
  { to: "/fleet", label: "Fleet ranking" },
  { to: "/workorder", label: "Work orders" },
];

export default function App() {
  const { pathname } = useLocation();
  const user = getUser();

  // The login page is full screen, without the sidebar.
  if (pathname === "/login") {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen md:flex">
      <aside className="bg-ink text-white md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:flex md:flex-col">
        <div className="px-5 py-4 md:py-6">
          <p className="font-display text-2xl font-semibold leading-none">SmartMaintain AI</p>
          <p className="mt-1 text-sm text-slate-300">Machine failure prediction</p>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:overflow-visible md:pb-0">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded px-3 py-2 text-sm font-medium ${
                  isActive ? "bg-white text-ink" : "text-slate-200 hover:bg-white/10"
                }`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>

        {user && (
          <div className="hidden md:block mt-auto border-t border-white/10 px-5 py-4">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-slate-300 capitalize">{user.role}</p>
            <button onClick={logout} className="mt-2 text-sm underline text-slate-200 hover:text-white">
              Sign out
            </button>
          </div>
        )}
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 md:px-10 md:py-8">
        <div className="mx-auto max-w-5xl">
          <Routes>
            <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/predict" element={<ProtectedRoute><Predict /></ProtectedRoute>} />
            <Route path="/explain/:id?" element={<ProtectedRoute><Explain /></ProtectedRoute>} />
            <Route path="/suggestions/:id?" element={<ProtectedRoute><Suggestions /></ProtectedRoute>} />
            <Route path="/history" element={<ProtectedRoute><History /></ProtectedRoute>} />
            <Route path="/whatif" element={<ProtectedRoute><WhatIf /></ProtectedRoute>} />
            <Route path="/fleet" element={<ProtectedRoute><Fleet /></ProtectedRoute>} />
            <Route path="/workorder" element={<ProtectedRoute><WorkOrder /></ProtectedRoute>} />
            <Route path="*" element={<p>Page not found.</p>} />
          </Routes>
        </div>
      </main>
    </div>
  );
}