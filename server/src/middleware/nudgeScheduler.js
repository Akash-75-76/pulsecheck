import { runPassIfQuiet } from "../services/scheduler.js";

// Only used on the hosted site (see api/index.js). `keepAlive` lets the work go
// on after the answer has been sent.
export function nudgeScheduler(req, res, next) {
  const keepAlive = req.app.locals.keepAlive;
  if (keepAlive) {
    keepAlive(
      runPassIfQuiet().catch((err) => console.error("Scheduler: nudged pass failed:", err))
    );
  }
  next();
}
