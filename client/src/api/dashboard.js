import { apiRequest } from "./client.js";

export function getDashboard() {
  return apiRequest("/dashboard");
}
