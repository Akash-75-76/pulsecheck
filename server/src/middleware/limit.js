import { takeOne } from "../services/limits.js";

const byAddress = (req) => req.ip;
export const byUser = (req) => req.userId;
export const wholeSite = () => "everyone";

export function limit({ name, max, windowMs, by = byAddress, message }) {
  return async (req, res, next) => {
    if (process.env.NODE_ENV === "test" && process.env.TEST_LIMITS !== "true") return next();
    const count = await takeOne(name, by(req), windowMs);
    if (count > max) {
      return res
        .status(429)
        .json({ message: message || "Too many requests. Please try again later." });
    }
    next();
  };
}
