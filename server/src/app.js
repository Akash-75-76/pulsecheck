import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRoutes from "./routes/authRoutes.js";
import monitorRoutes from "./routes/monitorRoutes.js";
import incidentRoutes from "./routes/incidentRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import { demoTarget } from "./controllers/demoController.js";

const app = express();

// Vercel puts the visitor's address in x-forwarded-for. Locally nothing sits in
// front of the API, so the header must not be trusted there.
app.set("trust proxy", process.env.VERCEL ? 1 : false);

app.use(helmet());
// Fails closed (no origin allowed) rather than open if CLIENT_URL isn't set.
app.use(cors({ origin: process.env.CLIENT_URL || false }));
app.use(express.json({ limit: "10kb" }));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.get("/api/demo/:key", demoTarget);

app.use("/api/auth", authRoutes);
app.use("/api/monitors", monitorRoutes);
app.use("/api/incidents", incidentRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use((req, res) => res.status(404).json({ message: "Route not found" }));

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? "Something went wrong" : err.message });
});

export default app;
