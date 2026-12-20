import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { validate, validateParams } from "../middleware/validate.js";
import { updateIncidentSchema } from "../validation/incidentSchemas.js";
import { idParamSchema } from "../validation/monitorSchemas.js";
import { updateIncident } from "../controllers/incidentController.js";

const router = Router();

router.use(requireAuth);

router.patch("/:id", validateParams(idParamSchema), validate(updateIncidentSchema), updateIncident);

export default router;
