import Monitor from "../models/Monitor.js";

// The practice API itself. PulseCheck calls it over the internet like any other URL.
export async function demoTarget(req, res) {
  res.set("Cache-Control", "no-store");
  const monitor = await Monitor.findOne({ "demo.key": req.params.key }).select("demo").lean();
  if (!monitor) return res.status(404).json({ message: "This practice API no longer exists" });
  if (!monitor.demo.healthy) return res.status(503).json({ status: "broken on purpose" });
  return res.json({ status: "ok" });
}
