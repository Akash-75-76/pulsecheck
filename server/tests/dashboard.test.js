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
  const email = `dashuser${userCounter}-${Date.now()}@example.com`;
  const res = await request(app)
    .post("/api/auth/signup")
    .send({ email, password: "correct-horse" });
  return { token: res.body.token, userId: res.body.user.id };
}

function authed(token) {
  return { Authorization: `Bearer ${token}` };
}

describe("GET /api/dashboard", () => {
  it("returns totals and per-monitor uptime, scoped to the logged-in user", async () => {
    const userA = await createUserAndToken();
    const userB = await createUserAndToken();

    const upMonitor = await Monitor.create({
      user: userA.userId,
      name: "Up site",
      url: "https://up.example.com",
      status: "up",
      isPaused: false,
    });
    const downMonitor = await Monitor.create({
      user: userA.userId,
      name: "Down site",
      url: "https://down.example.com",
      status: "down",
      isPaused: false,
    });
    const pausedMonitor = await Monitor.create({
      user: userA.userId,
      name: "Paused site",
      url: "https://paused.example.com",
      status: "pending",
      isPaused: true,
    });
    await Monitor.create({
      user: userB.userId,
      name: "Other user's site",
      url: "https://other.example.com",
      status: "up",
      isPaused: false,
    });

    const now = Date.now();
    const checksWithinWindow = [
      { ok: true, checkedAt: new Date(now - 1000) },
      { ok: true, checkedAt: new Date(now - 2000) },
      { ok: true, checkedAt: new Date(now - 3000) },
      { ok: false, checkedAt: new Date(now - 4000) },
    ];
    for (const c of checksWithinWindow) {
      await Check.create({ monitor: upMonitor._id, ok: c.ok, checkedAt: c.checkedAt });
    }

    const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000);
    await Check.create({ monitor: downMonitor._id, ok: false, checkedAt: twoDaysAgo });
    await Check.create({ monitor: downMonitor._id, ok: true, checkedAt: twoDaysAgo });

    await Incident.create({ monitor: downMonitor._id, isOpen: true });

    const res = await request(app).get("/api/dashboard").set(authed(userA.token));

    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({
      monitors: 3,
      up: 1,
      down: 1,
      paused: 1,
      openIncidents: 1,
    });

    expect(res.body.monitors).toHaveLength(3);
    const byId = Object.fromEntries(res.body.monitors.map((m) => [m.id, m]));

    expect(byId[upMonitor._id.toString()].uptimePercent).toBe(75);
    expect(byId[downMonitor._id.toString()].uptimePercent).toBeNull();
    expect(byId[pausedMonitor._id.toString()].uptimePercent).toBeNull();

    const otherUserSiteNames = res.body.monitors.map((m) => m.name);
    expect(otherUserSiteNames).not.toContain("Other user's site");
  });
});
