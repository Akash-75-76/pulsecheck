import jwt from "jsonwebtoken";

const INVALID_TOKEN_MESSAGE = "Invalid or missing token";

function readUserId(req) {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET).sub;
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const userId = readUserId(req);
  if (!userId) return res.status(401).json({ message: INVALID_TOKEN_MESSAGE });
  req.userId = userId;
  next();
}

// For sign-up: a guest who sends their token keeps their monitors.
export function optionalAuth(req, res, next) {
  req.userId = readUserId(req);
  next();
}
