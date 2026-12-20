import Monitor from "../models/Monitor.js";
import Check from "../models/Check.js";
import Incident from "../models/Incident.js";
import { runCheck } from "./checker.js";
import { applyCheckResult } from "./incidentRules.js";

const MAX_MONITORS_PER_PASS = 20;
const LOOP_INTERVAL_MS = 15_000;

let intervalHandle = null;
let isRunning = false;

export async function claimMonitor(monitor) {
  try {
    return await Monitor.findOneAndUpdate(
      { _id: monitor._id, nextCheckAt: monitor.nextCheckAt, isPaused: false },
      { nextCheckAt: new Date(Date.now() + monitor.intervalMinutes * 60_000) },
      { returnDocument: "after" }
    );
  } catch (err) {
    console.error(`Scheduler: failed to claim monitor ${monitor._id}:`, err);
    return null;
  }
}

async function processMonitor(monitor) {
  try {
    const result = await runCheck(monitor.url);

    await Check.create({
      monitor: monitor._id,
      ok: result.ok,
      statusCode: result.statusCode,
      responseTimeMs: result.responseTimeMs,
      error: result.error,
    });

    const rule = applyCheckResult({
      ok: result.ok,
      consecutiveFailures: monitor.consecutiveFailures,
    });

    const update = { consecutiveFailures: rule.consecutiveFailures };
    if (rule.status !== null) update.status = rule.status;
    await Monitor.updateOne({ _id: monitor._id }, update);

    if (rule.incidentAction === "open") {
      try {
        await Incident.create({ monitor: monitor._id, isOpen: true, cause: result.error });
      } catch (err) {
        if (err.code !== 11000) throw err;
        // Partial unique index says one is already open - treat as already open, not a crash.
      }
    } else if (rule.incidentAction === "close") {
      await Incident.updateMany(
        { monitor: monitor._id, isOpen: true },
        { isOpen: false, resolvedAt: new Date() }
      );
    }
  } catch (err) {
    console.error(`Scheduler: check failed for monitor ${monitor._id}:`, err);
  }
}

export async function runSchedulerPass() {
  const dueMonitors = await Monitor.find({
    isPaused: false,
    nextCheckAt: { $lte: new Date() },
  })
    .sort({ nextCheckAt: 1 })
    .limit(MAX_MONITORS_PER_PASS);

  const claimed = [];
  for (const monitor of dueMonitors) {
    const result = await claimMonitor(monitor);
    if (result) claimed.push(result);
  }

  await Promise.all(claimed.map(processMonitor));
}

async function tick() {
  if (isRunning) return;
  isRunning = true;
  try {
    await runSchedulerPass();
  } catch (err) {
    console.error("Scheduler: pass failed:", err);
  } finally {
    isRunning = false;
  }
}

export function start() {
  if (intervalHandle) return;
  tick();
  intervalHandle = setInterval(tick, LOOP_INTERVAL_MS);
}

export function stop() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
