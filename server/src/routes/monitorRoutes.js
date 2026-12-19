import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { validate, validateParams } from "../middleware/validate.js";
import {
  createMonitorSchema,
  updateMonitorSchema,
  idParamSchema,
} from "../validation/monitorSchemas.js";
import {
  createMonitor,
  listMonitors,
  updateMonitor,
  deleteMonitor,
  listChecks,
  listIncidents,
} from "../controllers/monitorController.js";

const router = Router();

router.use(requireAuth);

router.get("/", listMonitors);
router.post("/", validate(createMonitorSchema), createMonitor);
router.patch("/:id", validateParams(idParamSchema), validate(updateMonitorSchema), updateMonitor);
router.delete("/:id", validateParams(idParamSchema), deleteMonitor);
router.get("/:id/checks", validateParams(idParamSchema), listChecks);
router.get("/:id/incidents", validateParams(idParamSchema), listIncidents);

export default router;
