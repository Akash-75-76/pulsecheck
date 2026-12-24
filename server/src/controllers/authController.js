import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { createGuest, keepGuest } from "../services/guests.js";

const INCORRECT_CREDENTIALS_MESSAGE = "Incorrect email or password";

// Compared against when the email is unknown, so both answers take equally long.
const UNUSED_HASH = bcrypt.hashSync("no-account-uses-this", 10);

function signToken(userId) {
  return jwt.sign({ sub: userId.toString() }, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });
}

function toPublicUser(user) {
  return {
    id: user._id.toString(),
    email: user.isGuest ? null : user.email,
    isGuest: user.isGuest,
    expiresAt: user.expiresAt ?? null,
  };
}

function sendSession(res, status, user) {
  return res.status(status).json({ token: signToken(user._id), user: toPublicUser(user) });
}

export async function signup(req, res) {
  const { email, password } = req.body;

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const kept = req.userId ? await keepGuest(req.userId, { email, passwordHash }) : null;
    return sendSession(res, 201, kept ?? (await User.create({ email, passwordHash })));
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }
    throw err;
  }
}

export async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email, isGuest: { $ne: true } }).select("+passwordHash");
  const matches = await bcrypt.compare(password, user?.passwordHash ?? UNUSED_HASH);
  if (!user || !matches) {
    return res.status(401).json({ message: INCORRECT_CREDENTIALS_MESSAGE });
  }

  return sendSession(res, 200, user);
}

export async function guest(req, res) {
  return sendSession(res, 201, await createGuest(req));
}

export async function me(req, res) {
  const user = await User.findById(req.userId);
  if (!user) return res.status(401).json({ message: "This account no longer exists" });
  return res.json(toPublicUser(user));
}
