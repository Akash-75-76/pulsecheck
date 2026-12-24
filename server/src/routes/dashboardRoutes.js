import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { nudgeScheduler } from "../middleware/nudgeScheduler.js";
import { getDashboard } from "../controllers/dashboardController.js";

const router = Router();

router.get("/", requireAuth, nudgeScheduler, getDashboard);

export default router;
