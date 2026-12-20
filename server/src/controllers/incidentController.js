import Incident from "../models/Incident.js";
import Monitor from "../models/Monitor.js";

async function findOwnedIncident(req, res) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    res.status(404).json({ message: "Incident not found" });
    return null;
  }

  const monitor = await Monitor.findOne({ _id: incident.monitor, user: req.userId });
  if (!monitor) {
    res.status(404).json({ message: "Incident not found" });
    return null;
  }

  return incident;
}

export async function updateIncident(req, res) {
  const incident = await findOwnedIncident(req, res);
  if (!incident) return;

  const { rootCause, resolutionNotes } = req.body;
  if (rootCause !== undefined) incident.rootCause = rootCause;
  if (resolutionNotes !== undefined) incident.resolutionNotes = resolutionNotes;

  await incident.save();
  return res.json(incident);
}
