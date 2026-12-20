import Monitor from "../models/Monitor.js";
import Check from "../models/Check.js";
import Incident from "../models/Incident.js";

const UPTIME_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function getDashboard(req, res) {
  const monitors = await Monitor.find({ user: req.userId }).sort({ createdAt: -1 });
  const monitorIds = monitors.map((m) => m._id);

  const totals = {
    monitors: monitors.length,
    up: monitors.filter((m) => m.status === "up").length,
    down: monitors.filter((m) => m.status === "down").length,
    paused: monitors.filter((m) => m.isPaused).length,
    openIncidents: await Incident.countDocuments({ monitor: { $in: monitorIds }, isOpen: true }),
  };

  const since = new Date(Date.now() - UPTIME_WINDOW_MS);
  const stats = await Check.aggregate([
    { $match: { monitor: { $in: monitorIds }, checkedAt: { $gte: since } } },
    {
      $group: {
        _id: "$monitor",
        total: { $sum: 1 },
        successful: { $sum: { $cond: ["$ok", 1, 0] } },
      },
    },
  ]);
  const statsByMonitor = new Map(stats.map((s) => [s._id.toString(), s]));

  const monitorsWithUptime = monitors.map((monitor) => {
    const stat = statsByMonitor.get(monitor._id.toString());
    const uptimePercent = stat ? Math.round((stat.successful / stat.total) * 10000) / 100 : null;

    return {
      id: monitor._id,
      name: monitor.name,
      url: monitor.url,
      status: monitor.status,
      isPaused: monitor.isPaused,
      uptimePercent,
    };
  });

  return res.json({ totals, monitors: monitorsWithUptime });
}
