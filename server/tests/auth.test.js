import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import request from "supertest";
import app from "../src/app.js";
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

const credentials = { email: "jane@example.com", password: "correct-horse" };

describe("POST /api/auth/signup", () => {
  it("creates a new account and never returns the password hash", async () => {
    const res = await request(app).post("/api/auth/signup").send(credentials);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.user).toEqual({
      id: expect.any(String),
      email: credentials.email,
      isGuest: false,
      expiresAt: null,
    });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/i);
  });

  it("rejects a duplicate email with 409", async () => {
    await request(app).post("/api/auth/signup").send(credentials);
    const res = await request(app).post("/api/auth/signup").send(credentials);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already exists/i);
  });

  it("returns 400, not a crash, for a request with no body", async () => {
    const res = await request(app)
      .post("/api/auth/signup")
      .set("Content-Type", "application/json");

    expect(res.status).toBe(400);
    expect(res.body.message).toBeTypeOf("string");
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with the right password", async () => {
    await request(app).post("/api/auth/signup").send(credentials);
    const res = await request(app).post("/api/auth/login").send(credentials);

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf("string");
  });

  it("gives the same message for a wrong password and for an unknown email", async () => {
    await request(app).post("/api/auth/signup").send(credentials);

    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: credentials.email, password: "nope-nope-nope" });

    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: "whatever123" });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });
});
