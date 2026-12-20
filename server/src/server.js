import mongoose from "mongoose";
import app from "./app.js";
import { start as startScheduler } from "./services/scheduler.js";

const { MONGO_URI, PORT = 5000 } = process.env;

try {
  await mongoose.connect(MONGO_URI);
  startScheduler();
  app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
} catch (err) {
  console.error("Could not start the server:", err.message);
  process.exit(1);
}
