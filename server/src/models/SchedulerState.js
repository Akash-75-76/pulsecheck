import mongoose from "mongoose";

const schedulerStateSchema = new mongoose.Schema({
  _id: String,
  startedAt: Date,
});

export default mongoose.model("SchedulerState", schedulerStateSchema);
