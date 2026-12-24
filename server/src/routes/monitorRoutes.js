import { Router } from "express";
import { HOUR_MS } from "../config.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { limit, byUser } from "../middleware/limit.js";
import { nudgeScheduler } from "../middleware/nudgeScheduler.js";
import { validate, validateParams } from "../middleware/validate.js";
import {
  createMonitorSchema,
  updateMonitorSchema,
  demoHealthSchema,
  idParamSchema,
} from "../validation/monitorSchemas.js";
import {
  checkNow,
  createMonitor,
  deleteMonitor,
  getMonitor,
  listChecks,
  listIncidents,
  listMonitors,
  setDemoHealth,
  updateMonitor,
} from "../controllers/monitorController.js";

// Saving a URL makes the server look it up, and "Check now" makes it call that
// URL. Both are limited so nobody can use them to flood someone else's site.
const saveLimit = limit({ name: "save-monitor", max: 60, windowMs: HOUR_MS, by: byUser });
const checkLimit = limit({
  name: "check-now",
  max: 20,
  windowMs: 60_000,
  by: byUser,
  message: "That's a lot of checks. Wait a minute and try again.",
});

const router = Router();
const hasId = validateParams(idParamSchema);

router.use(requireAuth);

router.get("/", listMonitors);
router.post("/", saveLimit, validate(createMonitorSchema), createMonitor);
router.get("/:id", hasId, nudgeScheduler, getMonitor);
router.patch("/:id", hasId, saveLimit, validate(updateMonitorSchema), updateMonitor);
router.delete("/:id", hasId, deleteMonitor);
router.post("/:id/check", hasId, checkLimit, checkNow);
router.post("/:id/demo", hasId, checkLimit, validate(demoHealthSchema), setDemoHealth);
router.get("/:id/checks", hasId, listChecks);
router.get("/:id/incidents", hasId, listIncidents);

export default router;
