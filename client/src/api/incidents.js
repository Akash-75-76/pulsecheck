import { apiRequest } from "./client.js";

export function updateIncident(id, data) {
  return apiRequest(`/incidents/${id}`, { method: "PATCH", body: data });
}
