import { Router } from "express";
import { DAY_MS, HOUR_MS } from "../config.js";
import { validate } from "../middleware/validate.js";
import { limit, wholeSite } from "../middleware/limit.js";
import { optionalAuth, requireAuth } from "../middleware/requireAuth.js";
import { signupSchema, loginSchema } from "../validation/authSchemas.js";
import { guest, login, me, signup } from "../controllers/authController.js";

const authLimit = limit({ name: "auth", max: 10, windowMs: HOUR_MS / 4 });
const guestLimit = limit({
  name: "guest",
  max: 8,
  windowMs: HOUR_MS,
  message: "You have started many guest demos. Try again in an hour, or sign up.",
});
const guestSiteLimit = limit({
  name: "guest-site",
  max: 300,
  windowMs: DAY_MS,
  by: wholeSite,
  message: "The guest demo is full for today. You can still sign up.",
});

const router = Router();

router.post("/signup", authLimit, optionalAuth, validate(signupSchema), signup);
router.post("/login", authLimit, validate(loginSchema), login);
router.post("/guest", guestLimit, guestSiteLimit, guest);
router.get("/me", requireAuth, me);

export default router;
