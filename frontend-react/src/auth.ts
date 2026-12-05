// Login state for the React app.
const API = (import.meta as any).env?.VITE_API_URL ?? "http://127.0.0.1:5000";
const TOKEN_KEY = "sm_token";
const USER_KEY = "sm_user";

export type User = { name: string; email: string; role: "operator" | "engineer" };

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const getUser = (): User | null => {
  try { return JSON.parse(localStorage.getItem(USER_KEY) ?? "null"); } catch { return null; }
};
export const isLoggedIn = () => !!getToken();

function save(token: string, user: User) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  window.location.href = "/login";
}

async function post(path: string, body: object) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
  save(data.token, data.user);
  return data.user as User;
}

export const login = (email: string, password: string) => post("/api/auth/login", { email, password });
export const register = (name: string, email: string, password: string) =>
  post("/api/auth/register", { name, email, password });

/**
 * Call once in main.tsx. Adds the login token to every request sent to your API
 * so your existing pages keep working. If a request comes back 401, the user is sent to /login.
 * (If your api.ts uses axios instead of fetch, see HOW_TO_ADD_LOGIN.md.)
 */
export function installAuthFetch() {
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const isApi = url.startsWith(API) || url.startsWith("/api");
    const isAuthCall = url.includes("/api/auth/");
    if (isApi && !isAuthCall && getToken()) {
      init = { ...init, headers: { ...(init.headers as any), Authorization: `Bearer ${getToken()}` } };
    }
    const res = await original(input, init);
    if (isApi && !isAuthCall && res.status === 401) logout();
    return res;
  };
}
