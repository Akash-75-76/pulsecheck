import { randomBytes } from "node:crypto";
import User from "../models/User.js";
import Monitor from "../models/Monitor.js";
import Check from "../models/Check.js";
import Incident from "../models/Incident.js";
import { DAY_MS, GUEST_LIFETIME_MS, HOUR_MS } from "../config.js";
import { checkMonitorNow } from "./monitorRunner.js";

const SAMPLE_STEP_MS = HOUR_MS / 2;
const OUTAGE_STEPS_AGO = 13; // the sample outage started 6.5 hours ago

function siteUrl(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL;
  if (process.env.VERCEL_ENV === "production") {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return `${req.protocol}://${req.get("host")}`;
}

// A day of history for the practice API, so the page isn't empty at first sight.
// Every document is marked as a sample and the screen says so.
async function addSampleHistory(monitor, expiresAt) {
  const now = Date.now();
  const steps = DAY_MS / SAMPLE_STEP_MS;
  const checks = [];

  for (let step = steps; step >= 1; step -= 1) {
    const failed = step <= OUTAGE_STEPS_AGO && step > OUTAGE_STEPS_AGO - 3;
    const slower = step === OUTAGE_STEPS_AGO + 1 || step === OUTAGE_STEPS_AGO + 2;
    const wave = 14 * Math.sin(step / 2.3) + 9 * Math.sin(step * 1.7);
    checks.push({
      monitor: monitor._id,
      ok: !failed,
      statusCode: failed ? 503 : 200,
      responseTimeMs: Math.round((slower ? 240 : 92) + wave),
      error: failed ? "Unexpected status code 503" : null,
      sample: true,
      checkedAt: new Date(now - step * SAMPLE_STEP_MS),
    });
  }

  await Check.insertMany(checks);
  await Incident.create({
    monitor: monitor._id,
    isOpen: false,
    cause: "Unexpected status code 503",
    startedAt: new Date(now - (OUTAGE_STEPS_AGO - 1) * SAMPLE_STEP_MS),
    resolvedAt: new Date(now - (OUTAGE_STEPS_AGO - 3) * SAMPLE_STEP_MS),
    rootCause: "A deploy opened more database connections than the plan allows.",
    resolutionNotes: "Rolled the deploy back, then lowered the pool size from 50 to 10.",
    sample: true,
    expiresAt,
  });
}

export async function createGuest(req) {
  const expiresAt = new Date(Date.now() + GUEST_LIFETIME_MS);
  const user = await User.create({
    email: `guest-${randomBytes(9).toString("hex")}@guest.invalid`,
    isGuest: true,
    expiresAt,
  });

  const key = randomBytes(12).toString("hex");
  const monitors = await Monitor.create(
    [
      { name: "Akash's portfolio", url: "https://akash-deshmukh.vercel.app", intervalMinutes: 5 },
      { name: "CodeArena", url: "https://codearena-xi-eight.vercel.app", intervalMinutes: 15 },
      {
        name: "Practice API",
        url: `${siteUrl(req)}/api/demo/${key}`,
        intervalMinutes: 1,
        demo: { key, healthy: true },
      },
    ].map((monitor) => ({ ...monitor, user: user._id, expiresAt })),
    { ordered: true }
  );

  await addSampleHistory(monitors.find((monitor) => monitor.demo), expiresAt);
  await Promise.all(monitors.map(checkMonitorNow));
  return user;
}

// Turns a guest into an account. Returns null if the user isn't a guest (any more).
export async function keepGuest(userId, { email, passwordHash }) {
  const user = await User.findOneAndUpdate(
    { _id: userId, isGuest: true },
    { $set: { email, passwordHash, isGuest: false }, $unset: { expiresAt: 1 } },
    { returnDocument: "after" }
  );
  if (!user) return null;

  const monitorIds = await Monitor.distinct("_id", { user: userId });
  await Monitor.updateMany({ user: userId }, { $unset: { expiresAt: 1 } });
  await Incident.updateMany({ monitor: { $in: monitorIds } }, { $unset: { expiresAt: 1 } });
  return user;
}
