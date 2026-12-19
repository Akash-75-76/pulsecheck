import mongoose from "mongoose";

const checkSchema = new mongoose.Schema({
  monitor: { type: mongoose.Schema.Types.ObjectId, ref: "Monitor", required: true },
  ok: { type: Boolean, required: true },
  statusCode: Number,
  responseTimeMs: Number,
  error: String,
  checkedAt: { type: Date, default: Date.now, expires: "7d" },
});

checkSchema.index({ monitor: 1, checkedAt: -1 });

export default mongoose.model("Check", checkSchema);
