import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { takeOne } from "../src/services/limits.js";
import { connectTestDB, clearTestDB, closeTestDB } from "./helpers/db.js";

beforeAll(connectTestDB);
afterEach(async () => {
  delete process.env.TEST_LIMITS;
  await clearTestDB();
});
afterAll(closeTestDB);

describe("limits", () => {
  it("counts every request, even when they arrive together", async () => {
    const counts = await Promise.all(
      Array.from({ length: 20 }, () => takeOne("test", "someone", 3_600_000))
    );
    expect(counts.sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(await takeOne("test", "someone else", 3_600_000)).toBe(1);
  });

  it("refuses the eleventh login attempt", async () => {
    process.env.TEST_LIMITS = "true";
    const attempt = () =>
      request(app).post("/api/auth/login").send({ email: "a@example.com", password: "wrong" });
    for (let i = 0; i < 10; i += 1) expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(429);
  });
});
