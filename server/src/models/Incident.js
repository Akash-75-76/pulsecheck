import mongoose from "mongoose";

const incidentSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: "Monitor", required: true },
  isOpen: { type: Boolean, default: true },
  cause: String,
  startedAt: { type: Date, default: Date.now },
  resolvedAt: Date,
  rootCause: { type: String, maxlength: 1000 },
  resolutionNotes: { type: String, maxlength: 1000 },
  sample: { type: Boolean, default: undefined },
  expiresAt: { type: Date, expires: 0 },
});

// The database itself allows only one open incident per monitor
incidentSchema.index(
  { monitor: 1 },
  { unique: true, partialFilterExpression: { isOpen: true } }
);

incidentSchema.index({ monitor: 1, startedAt: -1 });

export default mongoose.model("Incident", incidentSchema);
