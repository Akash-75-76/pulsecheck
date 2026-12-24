import Monitor from "../models/Monitor.js";
import Check from "../models/Check.js";
import Incident from "../models/Incident.js";
import { DAY_MS } from "../config.js";
import { percent } from "../utils/numbers.js";

const RECENT_CHECKS = 30;

export async function getDashboard(req, res) {
  const monitors = await Monitor.find({ user: req.userId }).sort({ _id: -1 });
  const monitorIds = monitors.map((m) => m._id);

  const [openIncidents, stats] = await Promise.all([
    Incident.find({ monitor: { $in: monitorIds }, isOpen: true }).sort({ startedAt: -1 }),
    // One query for every monitor together: the day's uptime and the last checks.
    Check.aggregate([
      { $match: { monitor: { $in: monitorIds }, checkedAt: { $gte: new Date(Date.now() - DAY_MS) } } },
      {
        $group: {
          _id: "$monitor",
          total: { $sum: 1 },
          successful: { $sum: { $cond: ["$ok", 1, 0] } },
          recent: {
            $topN: {
              n: RECENT_CHECKS,
              sortBy: { checkedAt: -1 },
              output: { ok: "$ok", ms: "$responseTimeMs", at: "$checkedAt", sample: "$sample" },
            },
          },
        },
      },
    ]),
  ]);
  const statsByMonitor = new Map(stats.map((s) => [s._id.toString(), s]));
  const active = monitors.filter((m) => !m.isPaused);

  return res.json({
    totals: {
      monitors: monitors.length,
      up: active.filter((m) => m.status === "up").length,
      down: active.filter((m) => m.status === "down").length,
      paused: monitors.length - active.length,
      openIncidents: openIncidents.length,
    },
    openIncidents: openIncidents.map((incident) => ({
      id: incident._id,
      monitorId: incident.monitor,
      cause: incident.cause,
      startedAt: incident.startedAt,
    })),
    monitors: monitors.map((monitor) => {
      const stat = statsByMonitor.get(monitor._id.toString());
      return {
        id: monitor._id,
        name: monitor.name,
        url: monitor.url,
        intervalMinutes: monitor.intervalMinutes,
        status: monitor.status,
        isPaused: monitor.isPaused,
        nextCheckAt: monitor.nextCheckAt,
        demoHealthy: monitor.demo ? monitor.demo.healthy : null,
        uptimePercent: percent(stat?.successful, stat?.total),
        // Oldest first, the way a chart is read.
        recent: (stat?.recent ?? []).reverse(),
      };
    }),
  });
}
