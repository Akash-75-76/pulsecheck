import { apiRequest } from "./client.js";

export function listMonitors() {
  return apiRequest("/monitors");
}

export function createMonitor(data) {
  return apiRequest("/monitors", { method: "POST", body: data });
}

export function updateMonitor(id, data) {
  return apiRequest(`/monitors/${id}`, { method: "PATCH", body: data });
}

export function deleteMonitor(id) {
  return apiRequest(`/monitors/${id}`, { method: "DELETE" });
}

export function listChecks(id) {
  return apiRequest(`/monitors/${id}/checks`);
}

export function listIncidents(id) {
  return apiRequest(`/monitors/${id}/incidents`);
}
