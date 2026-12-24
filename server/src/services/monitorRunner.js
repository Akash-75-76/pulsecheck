import Monitor from "../models/Monitor.js";
import Check from "../models/Check.js";
import Incident from "../models/Incident.js";
import { runCheck } from "./checker.js";
import { applyCheckResult } from "./incidentRules.js";

// A little longer than a check can take. If a server dies halfway, the monitor
// is free again after this.
const CHECK_LOCK_MS = 15_000;

// Reserves one monitor in one atomic update. It only succeeds if nobody else has
// moved nextCheckAt since we read it, and no other check is still running.
export async function claimMonitor(monitor) {
  const now = Date.now();
  return Monitor.findOneAndUpdate(
    {
      _id: monitor._id,
      nextCheckAt: monitor.nextCheckAt,
      isPaused: false,
      checkingUntil: { $not: { $gt: new Date(now) } },
    },
    {
      nextCheckAt: new Date(now + monitor.intervalMinutes * 60_000),
      checkingUntil: new Date(now + CHECK_LOCK_MS),
    },
    { returnDocument: "after" }
  );
}

async function updateIncidents(monitor, action, cause) {
  if (action === "open") {
    try {
      await Incident.create({
        monitor: monitor._id,
        isOpen: true,
        cause,
        expiresAt: monitor.expiresAt,
      });
    } catch (err) {
      // The database allows one open incident per monitor. It's already open.
      if (err.code !== 11000) throw err;
    }
  } else if (action === "close") {
    await Incident.updateMany(
      { monitor: monitor._id, isOpen: true },
      { isOpen: false, resolvedAt: new Date() }
    );
  }
}

// Checks a monitor that was just claimed, and records what happened.
export async function checkClaimedMonitor(monitor) {
  try {
    const result = await runCheck(monitor.url);
    const rule = applyCheckResult({
      ok: result.ok,
      consecutiveFailures: monitor.consecutiveFailures,
    });

    const update = { consecutiveFailures: rule.consecutiveFailures };
    if (rule.status !== null) update.status = rule.status;

    // If the URL was changed or the monitor deleted while we were waiting for an
    // answer, this result belongs to something that no longer exists.
    const current = await Monitor.updateOne({ _id: monitor._id, url: monitor.url }, update);
    if (current.matchedCount === 0) return null;

    const check = await Check.create({
      monitor: monitor._id,
      ok: result.ok,
      statusCode: result.statusCode,
      responseTimeMs: result.responseTimeMs,
      error: result.error,
    });
    await updateIncidents(monitor, rule.incidentAction, result.error);

    return { check, status: rule.status ?? monitor.status, incident: rule.incidentAction };
  } finally {
    await Monitor.updateOne({ _id: monitor._id }, { $unset: { checkingUntil: 1 } });
  }
}

// Returns null when the monitor is paused or being checked by someone else.
export async function checkMonitorNow(monitor) {
  const claimed = await claimMonitor(monitor);
  return claimed ? checkClaimedMonitor(claimed) : null;
}
