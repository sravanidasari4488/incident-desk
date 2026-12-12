# Please fix these backend issues from the review, and show me your plan first:
1. Fail fast at startup if MONGODB_URI, CLIENT_URL or JWT_SECRET is missing, or if JWT_SECRET is shorter than 32 characters.
2. Add one shared helper that requires a value to be a string before trimming it, and use it for title, description, service, note, name, severity and status. Move createError into one shared file under server/src/utils.
3. In the error handler, log every error on the server, return a generic message for 5xx errors, and map Mongoose validation and cast errors to 400.
Explain each change briefly.

Plan: `6b1c380ecefa7ecc43667bca`
Repositories: sravanidasari4488/incident-desk

## Tasks

- [x] Add shared utils and migrate routes to them
- [x] Log, map Mongoose errors to 400, genericize 5xx
- [x] Validate required env vars at startup in server.js

---

Written by code0 when the plan was approved. The plan itself lives outside this
repository — see `~/.code0/plans/` — because a plan can span repositories and is
not a source file. This note is the thread back to it.
