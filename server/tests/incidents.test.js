import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import mongoose from "mongoose";
import { api, authHeader, registerUser, createIncident } from "./helpers/api.js";
import { connectTestDb, clearTestDb, disconnectTestDb } from "./helpers/db.js";

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

const patchStatus = (token, id, body) =>
  api.patch(`/api/incidents/${id}/status`).set(authHeader(token)).send(body);

describe("authentication", () => {
  it("rejects a request without a token with 401", async () => {
    const list = await api.get("/api/incidents");
    expect(list.status).toBe(401);
    expect(list.body.message).toBe("Authentication required");

    const create = await api.post("/api/incidents").send({
      title: "No auth",
      description: "No token supplied",
      service: "api",
      severity: "low",
    });
    expect(create.status).toBe(401);
  });

  it("rejects a garbage token with 401", async () => {
    const res = await api
      .get("/api/incidents")
      .set({ Authorization: "Bearer not-a-real-token" });
    expect(res.status).toBe(401);
    expect(res.body.message).toBe("Invalid or expired token");
  });
});

describe("POST /api/incidents", () => {
  it("creates an incident: 201, status open, creator set, timeline seeded", async () => {
    const { token, user } = await registerUser();

    const res = await api
      .post("/api/incidents")
      .set(authHeader(token))
      .send({
        title: "Cache is down",
        description: "Redis cluster unreachable from the api tier",
        service: "cache",
        severity: "critical",
      });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: "Cache is down",
      service: "cache",
      severity: "critical",
      status: "open",
      createdBy: user.id,
    });
    expect(res.body.timeline).toHaveLength(1);
    expect(res.body.timeline[0].note).toBe("Incident created");
  });

  it("rejects missing fields with 400", async () => {
    const { token } = await registerUser();
    const base = {
      title: "Title",
      description: "Description",
      service: "api",
      severity: "low",
    };

    for (const field of ["title", "description", "service", "severity"]) {
      const payload = { ...base };
      delete payload[field];
      const res = await api.post("/api/incidents").set(authHeader(token)).send(payload);
      expect(res.status, `missing ${field}`).toBe(400);
    }

    const blankTitle = await api
      .post("/api/incidents")
      .set(authHeader(token))
      .send({ ...base, title: "   " });
    expect(blankTitle.status).toBe(400);
  });

  it("rejects an invalid severity with 400", async () => {
    const { token } = await registerUser();
    const res = await api
      .post("/api/incidents")
      .set(authHeader(token))
      .send({
        title: "Bad severity",
        description: "Severity is not a known value",
        service: "api",
        severity: "catastrophic",
      });
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/incidents/:id/status", () => {
  it("allows open -> investigating -> resolved and appends timeline entries", async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);

    const investigating = await patchStatus(token, incident._id, {
      status: "investigating",
    });
    expect(investigating.status).toBe(200);
    expect(investigating.body.status).toBe("investigating");
    expect(investigating.body.timeline.at(-1).note).toBe(
      "Status changed from open to investigating"
    );

    const resolved = await patchStatus(token, incident._id, {
      status: "resolved",
    });
    expect(resolved.status).toBe(200);
    expect(resolved.body.status).toBe("resolved");
  });

  it("allows resolved -> investigating (reopen for follow-up)", async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);
    await patchStatus(token, incident._id, { status: "resolved" });

    const reopened = await patchStatus(token, incident._id, {
      status: "investigating",
    });
    expect(reopened.status).toBe(200);
    expect(reopened.body.status).toBe("investigating");
  });

  it("forbids resolved -> open with 400 and leaves status unchanged", async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);
    await patchStatus(token, incident._id, { status: "resolved" });

    const res = await patchStatus(token, incident._id, { status: "open" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Cannot change status from resolved to open");

    const after = await api
      .get(`/api/incidents/${incident._id}`)
      .set(authHeader(token));
    expect(after.body.status).toBe("resolved");
  });

  it("forbids a same-status change (open -> open) with 400", async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);

    const res = await patchStatus(token, incident._id, { status: "open" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Cannot change status from open to open");
  });

  it("returns 409 when expectedStatus is stale", async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token); // status: open

    const res = await patchStatus(token, incident._id, {
      status: "investigating",
      expectedStatus: "resolved", // stale: the incident is actually open
    });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Incident status changed to open");

    const after = await api
      .get(`/api/incidents/${incident._id}`)
      .set(authHeader(token));
    expect(after.body.status).toBe("open");
  });

  it("succeeds when expectedStatus matches the current status", async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);

    const res = await patchStatus(token, incident._id, {
      status: "investigating",
      expectedStatus: "open",
    });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("investigating");
  });

  it("rejects an unknown status value with 400", async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);

    const res = await patchStatus(token, incident._id, { status: "closed" });
    expect(res.status).toBe(400);
  });

  it("returns 404 for a well-formed but unknown id, 400 for a malformed id", async () => {
    const { token } = await registerUser();
    const unknownId = new mongoose.Types.ObjectId().toString();

    const missing = await patchStatus(token, unknownId, {
      status: "investigating",
    });
    expect(missing.status).toBe(404);

    const malformed = await patchStatus(token, "not-an-id", {
      status: "investigating",
    });
    expect(malformed.status).toBe(400);
    expect(malformed.body.message).toBe("Invalid incident id");
  });
});

describe("DELETE /api/incidents/:id", () => {
  it("forbids deletion by someone who is not the creator with 403", async () => {
    const creator = await registerUser();
    const other = await registerUser();
    const incident = await createIncident(creator.token);

    const res = await api
      .delete(`/api/incidents/${incident._id}`)
      .set(authHeader(other.token));
    expect(res.status).toBe(403);
    expect(res.body.message).toBe("Only the creator can delete this incident");

    // The incident must still exist.
    const after = await api
      .get(`/api/incidents/${incident._id}`)
      .set(authHeader(creator.token));
    expect(after.status).toBe(200);
  });

  it("allows the creator to delete: 200, then GET returns 404", async () => {
    const { token } = await registerUser();
    const incident = await createIncident(token);

    const res = await api
      .delete(`/api/incidents/${incident._id}`)
      .set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("Incident deleted");

    const after = await api
      .get(`/api/incidents/${incident._id}`)
      .set(authHeader(token));
    expect(after.status).toBe(404);
  });
});

describe("GET /api/incidents filters", () => {
  it("lists all incidents with pagination metadata by default", async () => {
    const { token } = await registerUser();
    await createIncident(token, { title: "First outage" });
    await createIncident(token, { title: "Second outage" });

    const res = await api.get("/api/incidents").set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.incidents).toHaveLength(2);
    expect(res.body.page).toBe(1);
    expect(res.body.limit).toBe(20);
  });

  it("filters by status", async () => {
    const { token } = await registerUser();
    const open = await createIncident(token, { title: "Still open" });
    const resolved = await createIncident(token, { title: "Already fixed" });
    await patchStatus(token, resolved._id, { status: "resolved" });

    const res = await api
      .get("/api/incidents?status=resolved")
      .set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.incidents[0]._id).toBe(resolved._id);

    const openRes = await api
      .get("/api/incidents?status=open")
      .set(authHeader(token));
    expect(openRes.body.total).toBe(1);
    expect(openRes.body.incidents[0]._id).toBe(open._id);
  });

  it("filters by severity", async () => {
    const { token } = await registerUser();
    await createIncident(token, { title: "Minor blip", severity: "low" });
    await createIncident(token, { title: "Major outage", severity: "critical" });

    const res = await api
      .get("/api/incidents?severity=critical")
      .set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.incidents[0].title).toBe("Major outage");
  });

  it("filters by search text (case-insensitive, on title)", async () => {
    const { token } = await registerUser();
    await createIncident(token, { title: "API gateway timeouts" });
    await createIncident(token, { title: "Database failover" });

    const res = await api
      .get("/api/incidents?search=gateway")
      .set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.incidents[0].title).toBe("API gateway timeouts");
  });

  it("rejects an unknown status filter with 400", async () => {
    const { token } = await registerUser();

    const res = await api
      .get("/api/incidents?status=bogus")
      .set(authHeader(token));
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(
      "Status must be one of: open, investigating, resolved"
    );
  });

  it("rejects an unknown severity filter with 400", async () => {
    const { token } = await registerUser();

    const res = await api
      .get("/api/incidents?severity=catastrophic")
      .set(authHeader(token));
    expect(res.status).toBe(400);
  });
});
