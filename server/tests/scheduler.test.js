import { vi, describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import mongoose from "mongoose";
import Monitor from "../src/models/Monitor.js";
import Check from "../src/models/Check.js";
import Incident from "../src/models/Incident.js";
import { connectTestDB, clearTestDB, closeTestDB } from "./helpers/db.js";

vi.mock("../src/services/checker.js", () => ({
  runCheck: vi.fn(),
}));

import { runCheck } from "../src/services/checker.js";
import { runSchedulerPass, claimMonitor } from "../src/services/scheduler.js";

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
  runCheck.mockReset();
});

afterAll(async () => {
  await closeTestDB();
});

function makeMonitor(overrides = {}) {
  return Monitor.create({
    user: new mongoose.Types.ObjectId(),
    name: "Test monitor",
    url: "https://example.com",
    intervalMinutes: 5,
    isPaused: false,
    status: "pending",
    consecutiveFailures: 0,
    nextCheckAt: new Date(Date.now() - 1000),
    ...overrides,
  });
}

describe("runSchedulerPass", () => {
  it("checks a due monitor once and advances its nextCheckAt", async () => {
    runCheck.mockResolvedValueOnce({ ok: true, statusCode: 200, responseTimeMs: 12, error: null });
    const monitor = await makeMonitor({ intervalMinutes: 5 });
    const originalNextCheckAt = monitor.nextCheckAt;

    await runSchedulerPass();

    const checks = await Check.find({ monitor: monitor._id });
    expect(checks).toHaveLength(1);
    expect(checks[0].ok).toBe(true);

    const updated = await Monitor.findById(monitor._id);
    expect(updated.nextCheckAt.getTime()).toBeGreaterThan(originalNextCheckAt.getTime());
    const expectedNext = Date.now() + 5 * 60_000;
    expect(Math.abs(updated.nextCheckAt.getTime() - expectedNext)).toBeLessThan(5000);
  });

  it("checks a monitor only once even when two passes run at the same moment", async () => {
    runCheck.mockResolvedValue({ ok: true, statusCode: 200, responseTimeMs: 5, error: null });
    const monitor = await makeMonitor();

    await Promise.all([runSchedulerPass(), runSchedulerPass()]);

    const checks = await Check.find({ monitor: monitor._id });
    expect(checks).toHaveLength(1);
  });

  it("opens exactly one incident after two failures and closes it on success", async () => {
    const monitor = await makeMonitor({ consecutiveFailures: 0, status: "pending" });

    runCheck.mockResolvedValueOnce({
      ok: false,
      statusCode: null,
      responseTimeMs: 10,
      error: "boom",
    });
    await runSchedulerPass();
    let updated = await Monitor.findById(monitor._id);
    expect(updated.consecutiveFailures).toBe(1);
    expect(await Incident.countDocuments({ monitor: monitor._id })).toBe(0);

    await Monitor.updateOne({ _id: monitor._id }, { nextCheckAt: new Date(Date.now() - 1000) });
    runCheck.mockResolvedValueOnce({
      ok: false,
      statusCode: null,
      responseTimeMs: 10,
      error: "boom again",
    });
    await runSchedulerPass();
    updated = await Monitor.findById(monitor._id);
    expect(updated.consecutiveFailures).toBe(2);
    expect(updated.status).toBe("down");
    let incidents = await Incident.find({ monitor: monitor._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].isOpen).toBe(true);
    expect(incidents[0].cause).toBe("boom again");

    await Monitor.updateOne({ _id: monitor._id }, { nextCheckAt: new Date(Date.now() - 1000) });
    runCheck.mockResolvedValueOnce({ ok: true, statusCode: 200, responseTimeMs: 10, error: null });
    await runSchedulerPass();
    updated = await Monitor.findById(monitor._id);
    expect(updated.status).toBe("up");
    expect(updated.consecutiveFailures).toBe(0);

    incidents = await Incident.find({ monitor: monitor._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].isOpen).toBe(false);
    expect(incidents[0].resolvedAt).toBeTruthy();
  });

  it("doesn't let one monitor's failure stop another monitor's check", async () => {
    const badMonitor = await makeMonitor({ url: "https://bad.example.com" });
    const goodMonitor = await makeMonitor({ url: "https://good.example.com" });

    runCheck.mockImplementation(async (url) => {
      if (url === "https://bad.example.com") {
        throw new Error("simulated crash");
      }
      return { ok: true, statusCode: 200, responseTimeMs: 7, error: null };
    });

    await runSchedulerPass();

    const goodChecks = await Check.find({ monitor: goodMonitor._id });
    expect(goodChecks).toHaveLength(1);

    const updatedGood = await Monitor.findById(goodMonitor._id);
    expect(updatedGood.nextCheckAt.getTime()).toBeGreaterThan(Date.now());

    const badChecks = await Check.find({ monitor: badMonitor._id });
    expect(badChecks).toHaveLength(0);
  });

  it("doesn't crash when opening an incident collides with one already open", async () => {
    const monitor = await makeMonitor({ consecutiveFailures: 1 });
    await Incident.create({ monitor: monitor._id, isOpen: true, cause: "pre-existing" });

    runCheck.mockResolvedValueOnce({
      ok: false,
      statusCode: null,
      responseTimeMs: 10,
      error: "boom",
    });

    await expect(runSchedulerPass()).resolves.toBeUndefined();

    const updated = await Monitor.findById(monitor._id);
    expect(updated.consecutiveFailures).toBe(2);
    expect(updated.status).toBe("down");

    const incidents = await Incident.find({ monitor: monitor._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].cause).toBe("pre-existing");
  });

  it("never checks a monitor that was paused between the find and the claim", async () => {
    const monitor = await makeMonitor({ isPaused: false });
    const staleSnapshot = {
      _id: monitor._id,
      nextCheckAt: monitor.nextCheckAt,
      intervalMinutes: monitor.intervalMinutes,
    };

    // Simulate the monitor being paused right after the scheduler's find step read it
    await Monitor.updateOne({ _id: monitor._id }, { isPaused: true });

    const claimed = await claimMonitor(staleSnapshot);
    expect(claimed).toBeNull();
    expect(runCheck).not.toHaveBeenCalled();

    const checks = await Check.find({ monitor: monitor._id });
    expect(checks).toHaveLength(0);

    const stillPaused = await Monitor.findById(monitor._id);
    expect(stillPaused.isPaused).toBe(true);
    expect(stillPaused.nextCheckAt.getTime()).toBe(monitor.nextCheckAt.getTime());
  });
});
