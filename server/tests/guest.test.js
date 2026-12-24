import http from "node:http";
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import User from "../src/models/User.js";
import Monitor from "../src/models/Monitor.js";
import Incident from "../src/models/Incident.js";
import Check from "../src/models/Check.js";
import { connectTestDB, clearTestDB, closeTestDB } from "./helpers/db.js";

let server;

// A real server on this machine, so the practice API is called over HTTP. The two
// public example sites are left out by pointing every monitor at it.
beforeAll(async () => {
  await connectTestDB();
  process.env.ALLOW_PRIVATE_URLS = "true";
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  process.env.PUBLIC_URL = `http://127.0.0.1:${server.address().port}`;
});

afterEach(clearTestDB);

afterAll(async () => {
  delete process.env.ALLOW_PRIVATE_URLS;
  delete process.env.PUBLIC_URL;
  await new Promise((resolve) => server.close(resolve));
  await closeTestDB();
});

async function startGuest() {
  const res = await request(server).post("/api/auth/guest");
  expect(res.status).toBe(201);
  const auth = { Authorization: `Bearer ${res.body.token}` };
  const { body } = await request(server).get("/api/dashboard").set(auth);
  return { auth, user: res.body.user, dashboard: body, demo: body.monitors.find((m) => m.demoHealthy !== null) };
}

const post = (path, auth, body) => request(server).post(path).set(auth).send(body);

describe("guest demo", () => {
  it("starts with a working practice API, and marks made-up history as a sample", async () => {
    const { user, demo } = await startGuest();

    expect(user).toMatchObject({ isGuest: true, email: null });
    expect(demo.status).toBe("up");
    expect(demo.recent.at(-1)).toMatchObject({ ok: true });
    expect(demo.recent.at(-1).sample).toBeUndefined();
    expect(demo.recent.slice(0, -1).every((check) => check.sample)).toBe(true);
    expect((await Incident.findOne()).sample).toBe(true);
  });

  it("opens an incident after the second failure and closes it after the fix", async () => {
    const { auth, demo } = await startGuest();
    const check = async () => (await post(`/api/monitors/${demo.id}/check`, auth)).body;

    await post(`/api/monitors/${demo.id}/demo`, auth, { healthy: false });
    expect(await check()).toMatchObject({ status: "up", incident: "none", check: { statusCode: 503 } });
    expect(await check()).toMatchObject({ status: "down", incident: "open" });

    const { body } = await request(server).get("/api/dashboard").set(auth);
    expect(body.openIncidents).toMatchObject([{ monitorId: demo.id, cause: "Unexpected status code 503" }]);

    await post(`/api/monitors/${demo.id}/demo`, auth, { healthy: true });
    expect(await check()).toMatchObject({ status: "up", incident: "close" });
    expect(await Incident.countDocuments({ isOpen: true })).toBe(0);
  });

  it("keeps everything when the guest signs up, and nothing expires any more", async () => {
    const { auth, user, demo } = await startGuest();
    await post(`/api/monitors/${demo.id}/demo`, auth, { healthy: false });
    await post(`/api/monitors/${demo.id}/check`, auth);
    await post(`/api/monitors/${demo.id}/check`, auth);

    const res = await post("/api/auth/signup", auth, { email: "kept@example.com", password: "correct-horse" });

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ id: user.id, email: "kept@example.com", isGuest: false, expiresAt: null });
    expect(await Monitor.countDocuments({ user: user.id, expiresAt: { $exists: false } })).toBe(3);
    expect(await Incident.countDocuments({ expiresAt: { $exists: true } })).toBe(0);
    const login = await request(server)
      .post("/api/auth/login")
      .send({ email: "kept@example.com", password: "correct-horse" });
    expect(login.status).toBe(200);
  });

  it("leaves the guest as it was when the email is already taken", async () => {
    await request(server).post("/api/auth/signup").send({ email: "taken@example.com", password: "correct-horse" });
    const { auth, user } = await startGuest();

    const res = await post("/api/auth/signup", auth, { email: "taken@example.com", password: "correct-horse" });

    expect(res.status).toBe(409);
    expect(await User.findById(user.id)).toMatchObject({ isGuest: true });
    expect(await Monitor.countDocuments({ user: user.id, expiresAt: { $exists: true } })).toBe(3);
  });

  it("gives a guest room for five monitors", async () => {
    const { auth } = await startGuest();
    const add = () => post("/api/monitors", auth, { name: "Mine", url: "https://example.com" });

    expect((await add()).status).toBe(201);
    expect((await add()).status).toBe(201);
    const sixth = await add();
    expect(sixth.status).toBe(400);
    expect(sixth.body.message).toMatch(/maximum of 5/);
  });

  it("doesn't let anyone else break or check it, or change its address", async () => {
    const { auth, demo } = await startGuest();
    const other = await startGuest();

    expect((await post(`/api/monitors/${demo.id}/demo`, other.auth, { healthy: false })).status).toBe(404);
    expect((await post(`/api/monitors/${demo.id}/check`, other.auth)).status).toBe(404);
    expect((await request(server).get(`/api/monitors/${demo.id}`).set(other.auth)).status).toBe(404);
    const moved = await request(server)
      .patch(`/api/monitors/${demo.id}`)
      .set(auth)
      .send({ url: "https://example.com" });
    expect(moved.status).toBe(400);
  });
});

describe("GET /api/monitors/:id", () => {
  it("adds uptime for a day and a week, and response times of good checks only", async () => {
    const { auth, demo } = await startGuest();
    await Check.deleteMany({});
    const hoursAgo = (hours) => new Date(Date.now() - hours * 3_600_000);
    await Check.create([
      { monitor: demo.id, ok: true, responseTimeMs: 100, checkedAt: hoursAgo(1) },
      { monitor: demo.id, ok: true, responseTimeMs: 300, checkedAt: hoursAgo(2) },
      { monitor: demo.id, ok: false, responseTimeMs: 9000, checkedAt: hoursAgo(3) },
      { monitor: demo.id, ok: true, responseTimeMs: 900, checkedAt: hoursAgo(50) },
    ]);

    const { body } = await request(server).get(`/api/monitors/${demo.id}`).set(auth);

    expect(body.stats).toEqual({ uptime24h: 66.67, uptime7d: 75, averageMs: 200, slowestMs: 300 });
  });
});
