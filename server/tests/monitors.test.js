import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import Monitor from "../src/models/Monitor.js";
import Check from "../src/models/Check.js";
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
  const email = `user${userCounter}-${Date.now()}@example.com`;
  const res = await request(app)
    .post("/api/auth/signup")
    .send({ email, password: "correct-horse" });
  return { token: res.body.token, userId: res.body.user.id };
}

function authed(token) {
  return { Authorization: `Bearer ${token}` };
}

const validMonitorBody = { name: "My Site", url: "https://example.com" };

describe("POST /api/monitors", () => {
  it("creates a monitor for the logged-in user", async () => {
    const { token, userId } = await createUserAndToken();
    const res = await request(app)
      .post("/api/monitors")
      .set(authed(token))
      .send(validMonitorBody);

    expect(res.status).toBe(201);
    expect(res.body.user).toBe(userId);
    expect(res.body.status).toBe("pending");
  });

  it("rejects a missing name", async () => {
    const { token } = await createUserAndToken();
    const res = await request(app)
      .post("/api/monitors")
      .set(authed(token))
      .send({ url: "https://example.com" });

    expect(res.status).toBe(400);
  });

  it("rejects a non-http url", async () => {
    const { token } = await createUserAndToken();
    const res = await request(app)
      .post("/api/monitors")
      .set(authed(token))
      .send({ name: "x", url: "ftp://example.com" });

    expect(res.status).toBe(400);
  });

  it("rejects an intervalMinutes that isn't 1, 5 or 15", async () => {
    const { token } = await createUserAndToken();
    const res = await request(app)
      .post("/api/monitors")
      .set(authed(token))
      .send({ name: "x", url: "https://example.com", intervalMinutes: 7 });

    expect(res.status).toBe(400);
  });

  it("rejects a url over 2048 characters", async () => {
    const { token } = await createUserAndToken();
    const longUrl = "https://example.com/" + "a".repeat(2050);
    const res = await request(app)
      .post("/api/monitors")
      .set(authed(token))
      .send({ name: "x", url: longUrl });

    expect(res.status).toBe(400);
  });

  it("rejects a url that resolves to the cloud metadata address", async () => {
    const { token } = await createUserAndToken();
    const res = await request(app)
      .post("/api/monitors")
      .set(authed(token))
      .send({ name: "x", url: "http://169.254.169.254" });

    expect(res.status).toBe(400);
    expect(res.body.errors.url).toBeTypeOf("string");
  });

  it("still allows a hostname that does not resolve", async () => {
    const { token } = await createUserAndToken();
    const res = await request(app)
      .post("/api/monitors")
      .set(authed(token))
      .send({ name: "x", url: "http://this-does-not-exist.invalid" });

    expect(res.status).toBe(201);
  });

  it("rejects a 21st monitor", async () => {
    const { token, userId } = await createUserAndToken();
    const seeds = Array.from({ length: 20 }, (_, i) => ({
      user: userId,
      name: `Monitor ${i}`,
      url: "https://example.com",
    }));
    await Monitor.create(seeds);

    const res = await request(app)
      .post("/api/monitors")
      .set(authed(token))
      .send(validMonitorBody);

    expect(res.status).toBe(400);
  });
});

describe("GET /api/monitors", () => {
  it("only returns the calling user's monitors", async () => {
    const userA = await createUserAndToken();
    const userB = await createUserAndToken();
    await Monitor.create({ user: userA.userId, name: "A1", url: "https://a.example.com" });
    await Monitor.create({ user: userB.userId, name: "B1", url: "https://b.example.com" });

    const resA = await request(app).get("/api/monitors").set(authed(userA.token));

    expect(resA.body).toHaveLength(1);
    expect(resA.body[0].name).toBe("A1");
  });
});

describe("ownership", () => {
  it("returns 404 for another user's monitor on patch, delete, checks and incidents", async () => {
    const userA = await createUserAndToken();
    const userB = await createUserAndToken();
    const monitor = await Monitor.create({
      user: userA.userId,
      name: "A1",
      url: "https://a.example.com",
    });

    const patchRes = await request(app)
      .patch(`/api/monitors/${monitor._id}`)
      .set(authed(userB.token))
      .send({ name: "hacked" });
    const deleteRes = await request(app)
      .delete(`/api/monitors/${monitor._id}`)
      .set(authed(userB.token));
    const checksRes = await request(app)
      .get(`/api/monitors/${monitor._id}/checks`)
      .set(authed(userB.token));
    const incidentsRes = await request(app)
      .get(`/api/monitors/${monitor._id}/incidents`)
      .set(authed(userB.token));

    expect(patchRes.status).toBe(404);
    expect(deleteRes.status).toBe(404);
    expect(checksRes.status).toBe(404);
    expect(incidentsRes.status).toBe(404);
  });

  it("returns 400, not 500, for an invalid id", async () => {
    const { token } = await createUserAndToken();
    const res = await request(app).get("/api/monitors/not-an-id/checks").set(authed(token));

    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/monitors/:id", () => {
  it("does not reset isPaused or intervalMinutes when patching only name", async () => {
    const { token, userId } = await createUserAndToken();
    const monitor = await Monitor.create({
      user: userId,
      name: "Old name",
      url: "https://example.com",
      isPaused: true,
      intervalMinutes: 15,
    });

    const res = await request(app)
      .patch(`/api/monitors/${monitor._id}`)
      .set(authed(token))
      .send({ name: "New name" });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe("New name");
    expect(res.body.isPaused).toBe(true);
    expect(res.body.intervalMinutes).toBe(15);
  });

  it("rejects an empty patch body", async () => {
    const { token, userId } = await createUserAndToken();
    const monitor = await Monitor.create({ user: userId, name: "x", url: "https://example.com" });

    const res = await request(app)
      .patch(`/api/monitors/${monitor._id}`)
      .set(authed(token))
      .send({});

    expect(res.status).toBe(400);
  });

  it("resets to pending and closes an open incident when the url changes", async () => {
    const { token, userId } = await createUserAndToken();
    const monitor = await Monitor.create({
      user: userId,
      name: "x",
      url: "https://old.example.com",
      status: "down",
      consecutiveFailures: 3,
    });
    const incident = await Incident.create({ monitor: monitor._id, isOpen: true });

    const res = await request(app)
      .patch(`/api/monitors/${monitor._id}`)
      .set(authed(token))
      .send({ url: "https://new.example.com" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("pending");
    expect(res.body.consecutiveFailures).toBe(0);

    const updatedIncident = await Incident.findById(incident._id);
    expect(updatedIncident.isOpen).toBe(false);
    expect(updatedIncident.resolvedAt).toBeTruthy();
  });

  it("sets nextCheckAt to now when resuming a paused monitor", async () => {
    const { token, userId } = await createUserAndToken();
    const farFuture = new Date(Date.now() + 1000 * 60 * 60 * 24);
    const monitor = await Monitor.create({
      user: userId,
      name: "x",
      url: "https://example.com",
      isPaused: true,
      nextCheckAt: farFuture,
    });

    const res = await request(app)
      .patch(`/api/monitors/${monitor._id}`)
      .set(authed(token))
      .send({ isPaused: false });

    expect(res.status).toBe(200);
    const nextCheckAt = new Date(res.body.nextCheckAt).getTime();
    expect(nextCheckAt).toBeLessThan(farFuture.getTime());
    expect(nextCheckAt).toBeGreaterThan(Date.now() - 5000);
  });
});

describe("DELETE /api/monitors/:id", () => {
  it("cascades delete to checks and incidents", async () => {
    const { token, userId } = await createUserAndToken();
    const monitor = await Monitor.create({ user: userId, name: "x", url: "https://example.com" });
    await Check.create({ monitor: monitor._id, ok: true, statusCode: 200, responseTimeMs: 50 });
    await Incident.create({ monitor: monitor._id, isOpen: true });

    const res = await request(app).delete(`/api/monitors/${monitor._id}`).set(authed(token));
    expect(res.status).toBe(204);

    const remainingChecks = await Check.countDocuments({ monitor: monitor._id });
    const remainingIncidents = await Incident.countDocuments({ monitor: monitor._id });
    expect(remainingChecks).toBe(0);
    expect(remainingIncidents).toBe(0);
  });
});
