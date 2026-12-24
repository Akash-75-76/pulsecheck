const BASE_URL = import.meta.env.VITE_API_URL || "/api";

export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message);
    this.status = status;
    this.errors = errors || {};
  }
}

function getToken() {
  return localStorage.getItem("token");
}

function handleUnauthorized() {
  localStorage.removeItem("token");
  if (window.location.pathname !== "/login") {
    window.location.assign("/login");
  }
}

export async function apiRequest(path, { method = "GET", body, withToken = true } = {}) {
  const token = withToken ? getToken() : null;
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection.", 0, {});
  }

  // Only a request that was actually carrying a token can have that token
  // rejected - a 401 from a request with no token (e.g. login with a wrong
  // password) is a normal API error, not a session expiring.
  if (res.status === 401 && token) {
    handleUnauthorized();
    throw new ApiError("Session expired. Please log in again.", 401, {});
  }

  if (res.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new ApiError(data?.message || "Something went wrong", res.status, data?.errors || {});
  }

  return data;
}
