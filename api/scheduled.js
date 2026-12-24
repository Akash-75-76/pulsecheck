// Runs every 15 minutes (see vercel.json). It has no public address, so only
// Vercel's scheduler can start it.
import { handleSchedule } from "@vercel/schedules";
import { checkEnv, connectDB } from "../server/src/db.js";
import { runUntilDone } from "../server/src/services/scheduler.js";

export const POST = handleSchedule(async () => {
  checkEnv();
  await connectDB();
  await runUntilDone();
});
