// The whole Express API as one Vercel Function. vercel.json sends /api/* here.
import { waitUntil } from "@vercel/functions";
import app from "../server/src/app.js";
import { checkEnv, connectDB } from "../server/src/db.js";

// Lets a check finish after the page has its answer.
app.locals.keepAlive = waitUntil;

export default async function handler(req, res) {
  try {
    checkEnv();
    await connectDB();
  } catch (err) {
    console.error("API not ready:", err.message);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ message: "The database can't be reached. Try again soon." }));
  }
  return app(req, res);
}
