import { describe, it, expect } from "vitest";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { requireAuth } from "../src/middleware/requireAuth.js";

function buildTestApp() {
  const app = express();
  app.get("/protected", requireAuth, (req, res) => {
    res.json({ userId: req.userId });
  });
  return app;
}

describe("requireAuth", () => {
  it("rejects a request with no Authorization header", async () => {
    const res = await request(buildTestApp()).get("/protected");
    expect(res.status).toBe(401);
  });

  it("rejects a malformed or invalid token", async () => {
    const res = await request(buildTestApp())
      .get("/protected")
      .set("Authorization", "Bearer not-a-real-token");
    expect(res.status).toBe(401);
  });

  it("lets a request through with a valid token", async () => {
    const token = jwt.sign({ sub: "user-123" }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    const res = await request(buildTestApp())
      .get("/protected")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.userId).toBe("user-123");
  });
});
