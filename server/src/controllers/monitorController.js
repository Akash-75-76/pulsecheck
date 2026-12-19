import Monitor from "../models/Monitor.js";
import Check from "../models/Check.js";
import Incident from "../models/Incident.js";

const MAX_MONITORS_PER_USER = 20;

async function findOwnedMonitor(req, res) {
  const monitor = await Monitor.findOne({ _id: req.params.id, user: req.userId });
  if (!monitor) {
    res.status(404).json({ message: "Monitor not found" });
    return null;
  }
  return monitor;
}

export async function createMonitor(req, res) {
  const count = await Monitor.countDocuments({ user: req.userId });
  if (count >= MAX_MONITORS_PER_USER) {
    return res.status(400).json({ message: "You have reached the maximum of 20 monitors" });
  }

  const monitor = await Monitor.create({
    ...req.body,
    user: req.userId,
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

export { findOwnedMonitor };
