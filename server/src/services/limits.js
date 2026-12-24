import { createHash } from "node:crypto";
import Counter from "../models/Counter.js";

// Adds one and returns the new count in a single database update, so two
// servers can't both take the last free place.
export async function takeOne(name, who, windowMs) {
  const windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  const person = createHash("sha256").update(String(who)).digest("hex").slice(0, 24);
  const _id = `${name}:${person}:${windowStart}`;
  const update = {
    $inc: { count: 1 },
    $setOnInsert: { expiresAt: new Date(windowStart + windowMs) },
  };
  const options = { upsert: true, returnDocument: "after" };

  try {
    return (await Counter.findOneAndUpdate({ _id }, update, options)).count;
  } catch (err) {
    // Two first requests at the same moment: one insert wins, the other retries.
    if (err.code !== 11000) throw err;
    return (await Counter.findOneAndUpdate({ _id }, update, options)).count;
  }
}
