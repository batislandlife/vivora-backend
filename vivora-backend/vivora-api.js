// vivora-api.js — drop-in client for the Vivora frontend.
// This replaces the artifact-only `window.storage` layer and the direct
// api.anthropic.com call in the current app. Wiring it into the React app is
// step (2)/(3); this file shows the exact calls the UI will make.

const API_BASE = import.meta?.env?.VITE_API_BASE || "http://localhost:8787";

// The token is issued once when the user picks a name, and stored on-device.
// (In a browser you'd use localStorage; inside a native shell, secure storage.)
let TOKEN = null;
export function setToken(t) { TOKEN = t; }
export function getToken() { return TOKEN; }

async function req(path, { method = "GET", body, auth = false } = {}) {
  const headers = { "content-type": "application/json" };
  if (auth && TOKEN) headers.authorization = "Bearer " + TOKEN;
  const res = await fetch(API_BASE + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.status);
  return data;
}

export const api = {
  // identity
  createUser: (name) => req("/api/users", { method: "POST", body: { name } }),
  me: () => req("/api/me", { auth: true }),

  // search
  search: ({ city, budget, people, cats }) => {
    const q = new URLSearchParams({ city, budget, people, cats: (cats || []).join(",") });
    return req("/api/search?" + q.toString());
  },

  // plans
  myPlans: () => req("/api/me/plans", { auth: true }),
  createPlan: (plan) => req("/api/plans", { method: "POST", body: plan, auth: true }),
  planByCode: (code) => req("/api/plans/" + code),
  joinByCode: (code) => req("/api/plans/" + code + "/join", { method: "POST", auth: true }),
  leave: (id) => req("/api/plans/" + id + "/leave", { method: "POST", auth: true }),
  pull: (id) => req("/api/plans/" + id, { method: "DELETE", auth: true }),
  report: (id, reason) => req("/api/plans/" + id + "/report", { method: "POST", body: { reason }, auth: true }),
};

/*
Example flow:

  const u = await api.createUser("Martin");
  setToken(u.token);                       // persist on device

  const { results, mode } = await api.search({ city: "London", budget: 25, people: 2, cats: ["food"] });

  const { plan } = await api.createPlan({
    activity: "Bowling then pizza", city: "Manchester", cat: "active",
    price: 12, when: "Tonight, 7pm", note: "Meet at the station",
  });
  // share plan.code with friends…

  const joined = await api.joinByCode("K7QP");
  const mine = await api.myPlans();         // host + joined plans, poll every few seconds
*/
