import mongoose from "mongoose";

const monitorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    url: { type: String, required: true, trim: true },
    intervalMinutes: { type: Number, enum: [1, 5, 15], default: 5 },
    isPaused: { type: Boolean, default: false },
    status: { type: String, enum: ["pending", "up", "down"], default: "pending" },
    consecutiveFailures: { type: Number, default: 0 },
    nextCheckAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

monitorSchema.index({ isPaused: 1, nextCheckAt: 1 });

export default mongoose.model("Monitor", monitorSchema);
