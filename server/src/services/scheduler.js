import Monitor from "../models/Monitor.js";
import SchedulerState from "../models/SchedulerState.js";
import { checkClaimedMonitor, claimMonitor } from "./monitorRunner.js";

const MAX_MONITORS_PER_PASS = 20;
const LOOP_INTERVAL_MS = 15_000;
const MIN_GAP_BETWEEN_NUDGES_MS = 10_000;

let intervalHandle = null;
let isRunning = false;

async function tryClaim(monitor) {
  try {
    return await claimMonitor(monitor);
  } catch (err) {
    console.error(`Scheduler: failed to claim monitor ${monitor._id}:`, err);
    return null;
  }
}

async function tryCheck(monitor) {
  try {
    await checkClaimedMonitor(monitor);
  } catch (err) {
    console.error(`Scheduler: check failed for monitor ${monitor._id}:`, err);
  }
}

// Checks up to 20 due monitors. Returns how many it found.
export async function runSchedulerPass() {
  const dueMonitors = await Monitor.find({
    isPaused: false,
    nextCheckAt: { $lte: new Date() },
  })
    .sort({ nextCheckAt: 1 })
    .limit(MAX_MONITORS_PER_PASS);

  const claimed = [];
  for (const monitor of dueMonitors) {
    const result = await tryClaim(monitor);
    if (result) claimed.push(result);
  }

  await Promise.all(claimed.map(tryCheck));
  return dueMonitors.length;
}

// For the job that runs every 15 minutes on the hosted site: keep going until
// nothing is due, but stop in time for the host's limit.
export async function runUntilDone({ maxMs = 200_000 } = {}) {
  const stopAt = Date.now() + maxMs;
  let found = 0;
  do {
    found = await runSchedulerPass();
  } while (found === MAX_MONITORS_PER_PASS && Date.now() < stopAt);
}

// A free host has no process that stays awake. So an open dashboard also asks
// for a pass, and this makes sure that only one starts every 10 seconds, no
// matter how many people are watching.
export async function runPassIfQuiet() {
  const now = Date.now();
  try {
    await SchedulerState.findOneAndUpdate(
      { _id: "pass", startedAt: { $lte: new Date(now - MIN_GAP_BETWEEN_NUDGES_MS) } },
      { startedAt: new Date(now) },
      { upsert: true }
    );
  } catch (err) {
    // The document exists but is too fresh, so the upsert tried to add a second one.
    if (err.code === 11000) return false;
    throw err;
  }
  await runSchedulerPass();
  return true;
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
