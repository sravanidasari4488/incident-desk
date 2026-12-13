# IncidentDesk

A small incident tracker for DevOps teams, built with the MERN stack (MongoDB, Express, React, Node.js).

Small tech teams usually handle outages through chat and calls. Nothing records how severe an incident was, what its status is, or how it was fixed, so the same problems get investigated again. IncidentDesk gives the team one place to log an incident, move it through a defined workflow, and keep a timeline of what happened.

It is a lightweight version of the core workflow in tools like Jira and PagerDuty, not a replacement for them. It does not detect outages or send alerts (see [Known limitations](#known-limitations)).

**Demo video:** https://drive.google.com/file/d/19oIb8kObXKWKyTxin8LGw5Zne0BTEanc/view?usp=sharing

## Screenshots

| Dashboard | Incident list (filtered) |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Incident list](docs/screenshots/incident-list.png) |

| Incident detail with timeline | New incident form |
|---|---|
| ![Incident detail](docs/screenshots/incident-detail.png) | ![New incident](docs/screenshots/new-incident.png) |

| Test suite (passing) | Stale status change returns 409 |
|---|---|
| ![Tests passing](docs/screenshots/tests-passing.png) | ![Postman 409](docs/screenshots/postman-409.png) |

The 409 screenshot shows a status change sent with a stale `expectedStatus` on an incident that had already moved on. The server rejects it and applies no change.

## Features

- **Authentication:** register and log in with email and password. Passwords are hashed with bcrypt and sessions use JWTs that expire after one day.
- **Incidents:** create an incident with a title, description, service, severity (low, medium, high, critical) and an optional related deployment, such as `deploy-2026-03-11-a3f2`.
- **Status workflow:** open, investigating and resolved, with only valid transitions allowed (see below). Every change adds an entry to the incident's timeline.
- **Timeline and notes:** each incident keeps a timeline of its creation, status changes and notes, with the time of each entry. Each entry also stores the ID of the user who made it, but the UI does not show author names yet.
- **Search and filters:** filter by status and severity, search by title, and page through results (up to 50 per page).
- **Dashboard:** counts by status and severity, computed with a MongoDB aggregation.
- **Delete:** only the person who created an incident can delete it.
- **Hardening:** security headers with `helmet`, per-IP rate limiting on login and register (429 after too many failed attempts; successful requests are not counted), and a health endpoint that reports database state (503 when the database is disconnected).
- **Validation and errors:** inputs are type-checked, trimmed and length-limited. Errors return a consistent `{ message }` with the right status code (400, 401, 403, 404, 409).

### Status rules

| From | Allowed next status |
|---|---|
| open | investigating, resolved |
| investigating | resolved, open |
| resolved | investigating |

The client sends the status it last saw (`expectedStatus`). If someone else changed the incident in the meantime, the server returns **409** instead of silently overwriting their change. The check and the update happen in one atomic MongoDB operation, so two simultaneous requests cannot both succeed.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router, Axios |
| Backend | Node.js, Express 5 (ES modules) |
| Database | MongoDB with Mongoose (MongoDB Atlas free tier during development) |
| Auth | bcryptjs, jsonwebtoken |
| Testing | Vitest, Supertest, mongodb-memory-server |

## Architecture

```
incident-desk/
├── client/                  React app (Vite)
│   └── src/
│       ├── api/axios.js         Axios instance, attaches the token, handles 401
│       ├── components/          Layout, protected route, badges, shared UI states
│       ├── constants/           Statuses, severities, allowed transitions, limits
│       ├── context/             Auth state (AuthContext)
│       ├── pages/               Login, Register, Dashboard, IncidentList,
│       │                        NewIncident, IncidentDetail
│       └── utils/errors.js      Turns API errors into readable messages
├── server/
│   ├── src/
│   │   ├── app.js               Builds and exports the Express app (no listen)
│   │   ├── server.js            Validates env, connects to MongoDB, starts listening
│   │   ├── routes/              auth.js, incidents.js
│   │   ├── models/              User.js, Incident.js
│   │   ├── middleware/          requireAuth.js (JWT check)
│   │   └── utils/               errors.js (createError), strings.js (input validation)
│   └── tests/                   API tests, helpers and setup
├── docs/screenshots/
└── .code0/tasks/            Task notes written by the Code0 extension
```

Design decisions:

- **`app.js` and `server.js` are separate.** The tests import the app directly and run it against an in-memory database, so they never touch a real one.
- **Fail fast on configuration.** The server refuses to start if `MONGODB_URI`, `CLIENT_URL` or `JWT_SECRET` is missing, or if `JWT_SECRET` is shorter than 32 characters.
- **One central error handler.** It logs every error, returns a generic message for 5xx responses so internals are never leaked, and maps Mongoose validation and cast errors to 400.
- **Validation in one place.** Shared helpers require values to be strings before trimming them. This closed a real bug found in review: a number sent as the password crashed bcrypt and returned a 500.
- **The client mirrors the server's rules** (transitions and length limits) so the UI only offers valid actions. The server remains the source of truth and enforces everything again.

### API

All `/api/incidents` routes require an `Authorization: Bearer <token>` header.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Log in and receive a token |
| POST | `/api/incidents` | Create an incident |
| GET | `/api/incidents` | List with `status`, `severity`, `search`, `page`, `limit` |
| GET | `/api/incidents/stats` | Counts by status and severity |
| GET | `/api/incidents/:id` | Get one incident with its timeline |
| PATCH | `/api/incidents/:id/status` | Change status (`status`, `expectedStatus`) |
| POST | `/api/incidents/:id/notes` | Add a note to the timeline |
| DELETE | `/api/incidents/:id` | Delete (creator only) |

## Setup

**Requirements:** Node.js 20.19 or newer, npm, and a MongoDB database (a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster or a local MongoDB).

```bash
git clone https://github.com/sravanidasari4488/incident-desk.git
cd incident-desk
```

### 1. Backend

```bash
cd server
npm install
cp .env.example .env        # on Windows: copy .env.example .env
```

Edit `server/.env`:

| Variable | Description |
|---|---|
| `PORT` | Port for the API (default 5000) |
| `MONGODB_URI` | MongoDB connection string |
| `CLIENT_URL` | Frontend origin allowed by CORS (default `http://localhost:5173`) |
| `JWT_SECRET` | Random string of at least 32 characters |

To generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Start the API:

```bash
npm run dev
```

### 2. Frontend

In a second terminal:

```bash
cd client
npm install
cp .env.example .env        # on Windows: copy .env.example .env
npm run dev
```

`client/.env` needs `VITE_API_URL=http://localhost:5000` (matching the backend port). Open http://localhost:5173, create an account and add an incident.

## Running the tests

```bash
cd server
npm test
```

The suite has 36 tests across authentication (12), incidents (21) and hardening (3: health check and rate limiting). It uses an in-memory MongoDB and sets its own environment variables, so you do not need a database or a `.env` file to run it.

What is covered: registration and login (including duplicate emails, wrong passwords and non-string passwords), requests without a token, incident creation and validation, every allowed and forbidden status transition, the 409 for a stale `expectedStatus`, delete permissions, list filters with invalid values, the database-aware health check, and the 429 on repeated auth attempts.

To check that the tests protect the rules, I temporarily allowed `resolved` to move back to `open` in the transitions table and ran the suite. One test failed as expected. I then reverted the change.

What is not covered yet: the notes endpoint, the stats endpoint, length-limit checks, the pagination cap and the startup environment checks. I checked the startup validation by running the server with each variable missing, and the API flows by hand in Postman.

## AI development experience

The assessment asked for the **Code0** VS Code extension, so I used it for the main backend work: scaffolding, the incident feature, review fixes, the atomic status update and the test suite. I used Claude outside the editor to plan the project, draft and tighten my prompts, and review the code Code0 produced before each next step.

How I worked:

1. I wrote each prompt to include the scope, the exact rules and the edge cases I cared about, and asked Code0 to show its plan first. Each plan is recorded in `.code0/tasks/`.
2. I read the generated code and ran it before moving on. I tested the API by hand in Postman, with a table of expected results for each request.
3. I asked for explanations alongside the code so that I understood every file well enough to explain it myself.

Things that did not go smoothly: Code0's free model was slow and hit its limit, so some work took much longer than planned. One small follow-up fix to the status handler (returning 400 instead of 409 for an invalid transition) and a later simplification were made in another editor. I reviewed and tested both before committing them.

### Code0 tasks

**1. Backend scaffold.** I asked Code0 for the Express 5 app with a separate `app.js` and `server.js`, CORS limited to the frontend, a health route, a 404 handler and a central error handler, and asked for its plan first.
- *What I checked:* I read each file, ran the server against my MongoDB Atlas cluster and called `/api/health`.
- *Outcome:* a working base. I could explain why the app and the server start-up are separate files.

**2. Incident model and routes.** I specified the fields, the status transitions, filters, pagination and the stats aggregation. I also asked for escaped regex search, 400 on invalid ids and `/stats` registered before `/:id`.
- *What I checked:* I tested each route in Postman against my expected results: create, validation errors, the 3-entry timeline after two status changes, and the forbidden transitions.
- *Outcome:* the full incident API. I understand why the route order matters and why the search text is escaped.

**3. Fixes from my code review, and hardening.** I fed review findings back to Code0: fail fast on missing configuration, one shared string-validation helper, a shared `createError`, and an error handler that hides internals on 5xx. In a later pass I asked it to add `helmet`, rate limiting on login and register, and a database-aware health check, with tests.
- *What I checked:* I started the server with each environment variable missing, and with a short `JWT_SECRET`, and confirmed it refused to start. I also sent a number as the password and got a 400 instead of a crash. After the hardening pass I ran the full test suite and checked that the app still worked in the browser.
- *Outcome:* stricter, more consistent backend behavior, a fixed password bug, and basic protection against brute-force logins.

**4. Atomic status updates and input limits.** I asked for a single conditional update (match the id and the expected status, set the status and push the timeline entry together), a 404 or 409 when it does not match, length limits and a page cap.
- *What I checked:* I tested valid, stale and disallowed changes in Postman and confirmed the 200, 409 and 400 responses, and that the timeline had exactly the expected entries. I traced the handler by hand to understand why two simultaneous requests cannot both win.
- *Outcome:* race-safe status changes and bounded inputs.

**5. API test suite.** I asked Code0 (Test Writer) for Vitest and Supertest tests on an in-memory database, covering the cases listed above.
- *What I checked:* I ran the suite, checked that the tests match my Postman expectations, and broke a transition rule on purpose to confirm a test fails. I also listed what the tests do not cover.
- *Outcome:* a repeatable regression suite, with its gaps documented above.

## Known limitations

- The login token is stored in `localStorage` and cannot be revoked before it expires.
- The register and login messages make it possible to tell which emails have accounts.
- Any signed-in user can read and update any incident. This is deliberate, because the app is meant as a shared team workspace, but there are no roles or teams yet. Only deletion is restricted to the creator.
- Status transitions and length limits are defined on both the client and the server and must be kept in sync by hand.
- Timeline entries store the author's user ID, but the API does not return the author's name and the UI does not show it.
- Route handlers in `server/src/routes/incidents.js` hold validation, business rules and database calls together. A next step would be to split them into controllers and a service layer.
- Adding a note uses load-and-save, while status changes use a single conditional update. Notes only append to the timeline, so there is no state to protect, but the two paths are not consistent.
- The app does not detect outages or send notifications. It only records what people enter.
- The app is not deployed. It runs locally.

## Future work

- Integrations with monitoring tools, so incidents can be opened automatically from alerts.
- Notifications (email or chat) when an incident is created or its status changes.
- Team and role support.
- AI-generated incident summaries from the timeline.
- Show author names in the timeline.
- Tests for the notes and stats endpoints, plus a few frontend tests.
