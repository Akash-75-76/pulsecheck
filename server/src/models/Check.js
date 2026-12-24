import mongoose from "mongoose";

const checkSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: "Monitor", required: true },
  ok: { type: Boolean, required: true },
  statusCode: Number,
  responseTimeMs: Number,
  error: String,
  // Made-up history for the guest demo. The screen labels it as a sample.
  sample: { type: Boolean, default: undefined },
  checkedAt: { type: Date, default: Date.now, expires: "7d" },
});

checkSchema.index({ monitor: 1, checkedAt: -1 });

export default mongoose.model("Check", checkSchema);
