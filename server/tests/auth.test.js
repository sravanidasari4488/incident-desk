import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { api, authHeader, registerUser } from "./helpers/api.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./helpers/db.js";

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe("POST /api/auth/register", () => {
  it("registers a user: 201, token + public user, and the token works", async () => {
    const res = await api
      .post("/api/auth/register")
      .send({
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "password123",
      });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: "Ada Lovelace",
      email: "ada@example.com",
    });
    // No credential material leaks in the public user shape.
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();

    // The issued token must authenticate against a protected route.
    const protectedRes = await api
      .get("/api/incidents")
      .set(authHeader(res.body.token));
    expect(protectedRes.status).toBe(200);
  });

  it("rejects a duplicate email with 409", async () => {
    const payload = {
      name: "Grace Hopper",
      email: "grace@example.com",
      password: "password123",
    };

    const first = await api.post("/api/auth/register").send(payload);
    expect(first.status).toBe(201);

    const second = await api.post("/api/auth/register").send(payload);
    expect(second.status).toBe(409);
    expect(second.body.message).toBe("Email already registered");
  });

  it("rejects a duplicate email regardless of case", async () => {
    const first = await api.post("/api/auth/register").send({
      name: "Margaret Hamilton",
      email: "margaret@example.com",
      password: "password123",
    });
    expect(first.status).toBe(201);

    const second = await api.post("/api/auth/register").send({
      name: "Margaret Hamilton",
      email: "MARGARET@EXAMPLE.COM",
      password: "password123",
    });
    expect(second.status).toBe(409);
  });

  it("rejects a number as the password with 400", async () => {
    const res = await api
      .post("/api/auth/register")
      .send({
        name: "Katherine Johnson",
        email: "katherine@example.com",
        password: 12345678,
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Email and password must be text");
  });

  it("rejects missing fields with 400", async () => {
    const cases = [
      // Missing name entirely
      { email: "noname@example.com", password: "password123" },
      // Blank name
      { name: "   ", email: "blankname@example.com", password: "password123" },
      // Missing email
      { name: "No Email", password: "password123" },
      // Missing password
      { name: "No Password", email: "nopassword@example.com" },
    ];

    for (const payload of cases) {
      const res = await api.post("/api/auth/register").send(payload);
      expect(res.status, JSON.stringify(payload)).toBe(400);
    }
  });

  it("rejects a short password (< 8 chars) with 400", async () => {
    const res = await api
      .post("/api/auth/register")
      .send({
        name: "Short Password",
        email: "short@example.com",
        password: "short",
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Password must be at least 8 characters");
  });

  it("rejects an invalid email format with 400", async () => {
    const res = await api
      .post("/api/auth/register")
      .send({
        name: "Bad Email",
        email: "not-an-email",
        password: "password123",
      });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Invalid email format");
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with correct credentials: 200 with token + user", async () => {
    const { credentials } = await registerUser({
      name: "Alan Turing",
      email: "alan@example.com",
      password: "password123",
    });

    const res = await api.post("/api/auth/login").send({
      email: credentials.email,
      password: credentials.password,
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: "Alan Turing",
      email: "alan@example.com",
    });
  });

  it("rejects a wrong password with 401", async () => {
    await registerUser({
      name: "Edsger Dijkstra",
      email: "edsger@example.com",
      password: "password123",
    });

    const res = await api.post("/api/auth/login").send({
      email: "edsger@example.com",
      password: "wrongpassword",
    });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Invalid email or password");
    expect(res.body.token).toBeUndefined();
  });

  it("rejects an unknown email with the same 401", async () => {
    const res = await api.post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "password123",
    });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Invalid email or password");
  });

  it("rejects a number as the password with 400", async () => {
    await registerUser({
      name: "Barbara Liskov",
      email: "barbara@example.com",
      password: "password123",
    });

    const res = await api.post("/api/auth/login").send({
      email: "barbara@example.com",
      password: 12345678,
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Email and password must be text");
  });

  it("rejects missing fields with 400", async () => {
    const missingPassword = await api
      .post("/api/auth/login")
      .send({ email: "someone@example.com" });
    expect(missingPassword.status).toBe(400);

    const missingEmail = await api
      .post("/api/auth/login")
      .send({ password: "password123" });
    expect(missingEmail.status).toBe(400);
  });
});
