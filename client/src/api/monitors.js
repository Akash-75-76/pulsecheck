import { apiRequest } from "./client.js";

export function getMonitor(id) {
  return apiRequest(`/monitors/${id}`);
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

export function checkNow(id) {
  return apiRequest(`/monitors/${id}/check`, { method: "POST" });
}

export function setDemoHealth(id, healthy) {
  return apiRequest(`/monitors/${id}/demo`, { method: "POST", body: { healthy } });
}

export function listChecks(id) {
  return apiRequest(`/monitors/${id}/checks`);
}

export function listIncidents(id) {
  return apiRequest(`/monitors/${id}/incidents`);
}
