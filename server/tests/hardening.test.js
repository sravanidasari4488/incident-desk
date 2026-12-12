import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import mongoose from "mongoose";
import { api } from "./helpers/api.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./helpers/db.js";

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe("GET /api/health", () => {
  it("reports ok/connected (200) when the database is connected", async () => {
    // Guard: this test asserts the connected state, so the stub from the
    // disconnected test below must not leak into it.
    expect(mongoose.connection.readyState).toBe(1);

    const res = await api.get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "connected" });

    // Helmet is wired in app.js ahead of every route, so its headers are
    // present here too: no fingerprint header, no MIME sniffing.
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("reports degraded/disconnected (503) when the database is not connected", async () => {
    // Stub readyState to disconnected (0) without dropping the real
    // connection; restore the prototype property afterwards.
    Object.defineProperty(mongoose.connection, "readyState", {
      value: 0,
      configurable: true,
    });

    try {
      const res = await api.get("/api/health");

      expect(res.status).toBe(503);
      expect(res.body).toEqual({
        status: "degraded",
        database: "disconnected",
      });
    } finally {
      delete mongoose.connection.readyState;
    }
  });
});

describe("auth rate limiting", () => {
  it("returns 429 { message } once the per-IP limit is exceeded, on login and register", async () => {
    // This file's only auth-route calls, so the limiter bucket starts empty.
    // Lower the limit (setup.js sets it very high for the other suites) and
    // restore it afterwards.
    const originalLimit = process.env.AUTH_RATE_LIMIT_MAX;
    process.env.AUTH_RATE_LIMIT_MAX = "3";

    try {
      // Invalid payloads still count against the limit but fail fast with
      // 400 before any database work — proving "not yet limited".
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const res = await api.post("/api/auth/login").send({});
        expect(res.status, `login attempt ${attempt}`).toBe(400);
      }

      // Fourth attempt from the same IP: throttled, JSON { message } shape.
      const throttledLogin = await api.post("/api/auth/login").send({});
      expect(throttledLogin.status).toBe(429);
      expect(throttledLogin.body).toEqual({
        message: "Too many authentication attempts. Please try again later.",
      });

      // The limiter is shared, so register from the same IP is throttled too.
      const throttledRegister = await api
        .post("/api/auth/register")
        .send({});
      expect(throttledRegister.status).toBe(429);
      expect(throttledRegister.body.message).toBe(
        "Too many authentication attempts. Please try again later."
      );
    } finally {
      process.env.AUTH_RATE_LIMIT_MAX = originalLimit;
    }
  });
});
