import { apiRequest } from "./client.js";

// A guest's token goes along, so the server can keep their monitors.
export function signup(email, password) {
  return apiRequest("/auth/signup", { method: "POST", body: { email, password } });
}

export function login(email, password) {
  return apiRequest("/auth/login", { method: "POST", body: { email, password }, withToken: false });
}

export function startGuest() {
  return apiRequest("/auth/guest", { method: "POST", withToken: false });
}

export function getMe() {
  return apiRequest("/auth/me");
}
