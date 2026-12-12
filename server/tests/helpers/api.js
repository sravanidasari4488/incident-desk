import request from "supertest";
import app from "../../src/app.js";

// The app is imported from src/app.js — never src/server.js — so starting
// the HTTP listener, loading .env and connecting to MONGODB_URI never happen.
export const api = request(app);

export const authHeader = (token) => ({ Authorization: `Bearer ${token}` });

let userCounter = 0;

/**
 * Register a fresh user through the real API and return { token, user }.
 * Each call uses a unique email so tests never collide within a file.
 */
export const registerUser = async (overrides = {}) => {
  userCounter += 1;
  const payload = {
    name: "Test User",
    email: `user${userCounter}@example.com`,
    password: "password123",
    ...overrides,
  };

  const res = await api.post("/api/auth/register").send(payload);
  if (res.status !== 201) {
    throw new Error(
      `registerUser expected 201, got ${res.status}: ${JSON.stringify(res.body)}`
    );
  }
  return { token: res.body.token, user: res.body.user, credentials: payload };
};

/** Create an incident through the real API as the given token's user. */
export const createIncident = async (token, overrides = {}) => {
  const payload = {
    title: "Database latency spike",
    description: "p95 latency on the primary database exceeded 2s for 10 minutes",
    service: "api",
    severity: "high",
    ...overrides,
  };

  const res = await api
    .post("/api/incidents")
    .set(authHeader(token))
    .send(payload);
  if (res.status !== 201) {
    throw new Error(
      `createIncident expected 201, got ${res.status}: ${JSON.stringify(res.body)}`
    );
  }
  return res.body;
};
