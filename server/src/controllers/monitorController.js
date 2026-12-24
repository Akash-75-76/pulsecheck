import Monitor from "../models/Monitor.js";
import Check from "../models/Check.js";
import Incident from "../models/Incident.js";
import User from "../models/User.js";
import { DAY_MS, MAX_GUEST_MONITORS, MAX_MONITORS } from "../config.js";
import { checkMonitorNow } from "../services/monitorRunner.js";
import { percent } from "../utils/numbers.js";

async function findOwnedMonitor(req, res) {
  const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId });
  if (!monitor) {
    res.status(404).json({ message: "Monitor not found" });
    return null;
  }
  return monitor;
}

export async function createMonitor(req, res) {
  const [user, count] = await Promise.all([
    User.findById(req.userId),
    Monitor.countDocuments({ user: req.userId }),
  ]);
  if (!user) return res.status(401).json({ message: "This account no longer exists" });

  const max = user.isGuest ? MAX_GUEST_MONITORS : MAX_MONITORS;
  if (count >= max) {
    const hint = user.isGuest ? `. Sign up to add up to ${MAX_MONITORS}` : "";
    return res.status(400).json({ message: `You have reached the maximum of ${max} monitors${hint}` });
  }

  const monitor = await Monitor.create({
    ...req.body,
    user: req.userId,
    expiresAt: user.expiresAt,
    status: "pending",
    nextCheckAt: new Date(),
  });

  return res.status(201).json(monitor);
}

export async function listMonitors(req, res) {
  const monitors = await Monitor.find({ user: req.userId }).sort({ createdAt: -1 });
  return res.json(monitors);
}

export async function updateMonitor(req, res) {
  const monitor = await findOwnedMonitor(req, res);
  if (!monitor) return;

  const { name, url, intervalMinutes, isPaused } = req.body;

  if (url !== undefined && url !== monitor.url) {
    if (monitor.demo) {
      return res.status(400).json({
        message: "The practice API has a fixed address",
        errors: { url: "Add a new monitor to check another address" },
      });
    }
    monitor.url = url;
    monitor.status = "pending";
    monitor.consecutiveFailures = 0;
    await Incident.updateMany(
      { monitor: monitor._id, isOpen: true },
      { isOpen: false, resolvedAt: new Date() }
    );
  }

  if (isPaused === false && monitor.isPaused === true) {
    monitor.nextCheckAt = new Date();
  }

  if (name !== undefined) monitor.name = name;
  if (intervalMinutes !== undefined) monitor.intervalMinutes = intervalMinutes;
  if (isPaused !== undefined) monitor.isPaused = isPaused;

  await monitor.save();
  return res.json(monitor);
}

export async function deleteMonitor(req, res) {
  const monitor = await Monitor.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!monitor) {
    return res.status(404).json({ message: "Monitor not found" });
  }

  await Check.deleteMany({ monitor: monitor._id });
  await Incident.deleteMany({ monitor: monitor._id });

  return res.status(204).send();
}

export async function listChecks(req, res) {
  const monitor = await findOwnedMonitor(req, res);
  if (!monitor) return;

  const checks = await Check.find({ monitor: monitor._id })
    .sort({ checkedAt: -1 })
    .limit(100);

  return res.json(checks);
}

export async function listIncidents(req, res) {
  const monitor = await findOwnedMonitor(req, res);
  if (!monitor) return;

  const incidents = await Incident.find({ monitor: monitor._id }).sort({ startedAt: -1 });

  return res.json(incidents);
}

export async function getMonitor(req, res) {
  const monitor = await findOwnedMonitor(req, res);
  if (!monitor) return;

  const now = Date.now();
  const [stats] = await Check.aggregate([
    { $match: { monitor: monitor._id, checkedAt: { $gte: new Date(now - 7 * DAY_MS) } } },
    { $set: { lastDay: { $gte: ["$checkedAt", new Date(now - DAY_MS)] } } },
    {
      $group: {
        _id: null,
        total7d: { $sum: 1 },
        up7d: { $sum: { $cond: ["$ok", 1, 0] } },
        total24h: { $sum: { $cond: ["$lastDay", 1, 0] } },
        up24h: { $sum: { $cond: [{ $and: ["$lastDay", "$ok"] }, 1, 0] } },
        averageMs: { $avg: { $cond: [{ $and: ["$lastDay", "$ok"] }, "$responseTimeMs", null] } },
        slowestMs: { $max: { $cond: [{ $and: ["$lastDay", "$ok"] }, "$responseTimeMs", null] } },
      },
    },
  ]);

  return res.json({
    ...monitor.toObject(),
    stats: {
      uptime24h: percent(stats?.up24h, stats?.total24h),
      uptime7d: percent(stats?.up7d, stats?.total7d),
      averageMs: stats?.averageMs == null ? null : Math.round(stats.averageMs),
      slowestMs: stats?.slowestMs ?? null,
    },
  });
}

export async function checkNow(req, res) {
  const monitor = await findOwnedMonitor(req, res);
  if (!monitor) return;
  if (monitor.isPaused) {
    return res.status(400).json({ message: "This monitor is paused. Resume it first" });
  }

  const outcome = await checkMonitorNow(monitor);
  if (!outcome) {
    return res.status(409).json({ message: "This monitor is being checked right now" });
  }
  return res.json(outcome);
}

export async function setDemoHealth(req, res) {
  const monitor = await Monitor.findOneAndUpdate(
    { _id: req.params.id, user: req.userId, demo: { $exists: true } },
    { "demo.healthy": req.body.healthy },
    { returnDocument: "after" }
  );
  if (!monitor) return res.status(404).json({ message: "Practice API not found" });
  return res.json(monitor);
}

export { findOwnedMonitor };
