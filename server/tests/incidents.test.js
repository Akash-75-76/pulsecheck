import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import app from "../src/app.js";
import Monitor from "../src/models/Monitor.js";
import Incident from "../src/models/Incident.js";
import { connectTestDB, clearTestDB, closeTestDB } from "./helpers/db.js";

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

let userCounter = 0;
async function createUserAndToken() {
  userCounter += 1;
  const email = `incuser${userCounter}-${Date.now()}@example.com`;
  const res = await request(app)
    .post("/api/auth/signup")
    .send({ email, password: "correct-horse" });
  return { token: res.body.token, userId: res.body.user.id };
}

function authed(token) {
  return { Authorization: `Bearer ${token}` };
}

describe("PATCH /api/incidents/:id", () => {
  it("updates rootCause and resolutionNotes for the owner", async () => {
    const { token, userId } = await createUserAndToken();
    const monitor = await Monitor.create({ user: userId, name: "x", url: "https://example.com" });
    const incident = await Incident.create({ monitor: monitor._id, isOpen: true });

    const res = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set(authed(token))
      .send({ rootCause: "DB pool exhausted", resolutionNotes: "Increased pool size" });

    expect(res.status).toBe(200);
    expect(res.body.rootCause).toBe("DB pool exhausted");
    expect(res.body.resolutionNotes).toBe("Increased pool size");
  });

  it("rejects a rootCause over 1000 characters", async () => {
    const { token, userId } = await createUserAndToken();
    const monitor = await Monitor.create({ user: userId, name: "x", url: "https://example.com" });
    const incident = await Incident.create({ monitor: monitor._id, isOpen: true });

    const res = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set(authed(token))
      .send({ rootCause: "a".repeat(1001) });

    expect(res.status).toBe(400);
  });

  it("rejects an empty body", async () => {
    const { token, userId } = await createUserAndToken();
    const monitor = await Monitor.create({ user: userId, name: "x", url: "https://example.com" });
    const incident = await Incident.create({ monitor: monitor._id, isOpen: true });

    const res = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set(authed(token))
      .send({});

    expect(res.status).toBe(400);
  });

  it("returns 400, not 500, for an invalid id", async () => {
    const { token } = await createUserAndToken();

    const res = await request(app)
      .patch("/api/incidents/not-an-id")
      .set(authed(token))
      .send({ rootCause: "x" });

    expect(res.status).toBe(400);
  });

  it("returns 404 for a well-formed but nonexistent id", async () => {
    const { token } = await createUserAndToken();
    const fakeId = new mongoose.Types.ObjectId();

    const res = await request(app)
      .patch(`/api/incidents/${fakeId}`)
      .set(authed(token))
      .send({ rootCause: "x" });

    expect(res.status).toBe(404);
  });

  it("returns 404 for another user's incident", async () => {
    const userA = await createUserAndToken();
    const userB = await createUserAndToken();
    const monitor = await Monitor.create({
      user: userA.userId,
      name: "x",
      url: "https://example.com",
    });
    const incident = await Incident.create({ monitor: monitor._id, isOpen: true });

    const res = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set(authed(userB.token))
      .send({ rootCause: "hacked" });

    expect(res.status).toBe(404);
  });
});
