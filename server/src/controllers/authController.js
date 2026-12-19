import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const INCORRECT_CREDENTIALS_MESSAGE = "Incorrect email or password";

function signToken(userId) {
  return jwt.sign({ sub: userId.toString() }, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });
}

function toPublicUser(user) {
  return { id: user._id.toString(), email: user.email };
}

export async function signup(req, res) {
  const { email, password } = req.body;

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ email, passwordHash });
    const token = signToken(user._id);
    return res.status(201).json({ token, user: toPublicUser(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res
        .status(409)
        .json({ message: "An account with this email already exists" });
    }
    throw err;
  }
}

export async function login(req, res) {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user) {
    return res.status(401).json({ message: INCORRECT_CREDENTIALS_MESSAGE });
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    return res.status(401).json({ message: INCORRECT_CREDENTIALS_MESSAGE });
  }

  const token = signToken(user._id);
  return res.status(200).json({ token, user: toPublicUser(user) });
}
