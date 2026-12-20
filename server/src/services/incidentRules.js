export function applyCheckResult({ ok, consecutiveFailures }) {
  if (ok) {
    return { consecutiveFailures: 0, status: "up", incidentAction: "close" };
  }

  const nextFailures = consecutiveFailures + 1;

  if (nextFailures === 1) {
    return { consecutiveFailures: nextFailures, status: null, incidentAction: "none" };
  }

  if (nextFailures === 2) {
    return { consecutiveFailures: nextFailures, status: "down", incidentAction: "open" };
  }

  return { consecutiveFailures: nextFailures, status: "down", incidentAction: "keep" };
}
