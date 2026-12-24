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
    // Set while a check is running, so the scheduler and "Check now" never overlap.
    checkingUntil: { type: Date, select: false },
    // Only on the practice API a guest gets: the owner can switch it off and on.
    demo: {
      type: new mongoose.Schema({ key: String, healthy: Boolean }, { _id: false }),
      default: undefined,
    },
    expiresAt: { type: Date, expires: 0 },
  },
  { timestamps: true }
);

monitorSchema.index({ isPaused: 1, nextCheckAt: 1 });
monitorSchema.index({ "demo.key": 1 }, { unique: true, sparse: true });

export default mongoose.model("Monitor", monitorSchema);
