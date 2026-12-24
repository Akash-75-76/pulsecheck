import app from "./app.js";
import { checkEnv, connectDB } from "./db.js";
import { start as startScheduler } from "./services/scheduler.js";

const { PORT = 5000 } = process.env;

try {
  checkEnv();
  await connectDB();
  startScheduler();
  app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
} catch (err) {
  console.error("Could not start the server:", err.message);
  process.exit(1);
}
