import { describe, it, expect } from "vitest";
import { applyCheckResult } from "../src/services/incidentRules.js";

describe("applyCheckResult", () => {
  it("success resets failures to 0, sets status up, and closes any open incident", () => {
    const result = applyCheckResult({ ok: true, consecutiveFailures: 3 });
    expect(result).toEqual({ consecutiveFailures: 0, status: "up", incidentAction: "close" });
  });

  it("a 1st failure increments to 1, leaves status unchanged, opens no incident", () => {
    const result = applyCheckResult({ ok: false, consecutiveFailures: 0 });
    expect(result).toEqual({ consecutiveFailures: 1, status: null, incidentAction: "none" });
  });

  it("a 2nd consecutive failure sets status down and opens an incident", () => {
    const result = applyCheckResult({ ok: false, consecutiveFailures: 1 });
    expect(result).toEqual({ consecutiveFailures: 2, status: "down", incidentAction: "open" });
  });

  it("later failures keep status down and keep the same incident", () => {
    const result = applyCheckResult({ ok: false, consecutiveFailures: 2 });
    expect(result).toEqual({ consecutiveFailures: 3, status: "down", incidentAction: "keep" });

    const resultAgain = applyCheckResult({ ok: false, consecutiveFailures: 10 });
    expect(resultAgain).toEqual({ consecutiveFailures: 11, status: "down", incidentAction: "keep" });
  });
});
