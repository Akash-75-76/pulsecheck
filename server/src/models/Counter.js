import mongoose from "mongoose";

// One document per limit, person and time window. MongoDB removes old windows.
const counterSchema = new mongoose.Schema({
  _id: String,
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, expires: 0 },
});

export default mongoose.model("Counter", counterSchema);
