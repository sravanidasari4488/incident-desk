// Test environment — set here, in-process, before any app code is imported.
//
// Vitest registers this file via `setupFiles`, which execute before the test
// modules (and therefore before `src/app.js` is imported). That ordering is
// what guarantees the app — and its JWT signing/verification — sees these
// test-only values.
//
// Deliberately NOT done here:
//   - No dotenv / no reading of server/.env. The suites must be hermetic and
//     must never depend on (or leak) the developer's real configuration.
//   - No MONGODB_URI. The database used by the tests is started by
//     tests/helpers/db.js (mongodb-memory-server) and pointed at explicitly;
//     src/server.js, which is the only module that reads MONGODB_URI and
//     loads .env, is never imported by the tests.

process.env.NODE_ENV = "test";

// Test-only secret. Must satisfy the >= 32 character rule enforced by
// src/server.js so tokens are minted under exactly the same constraints
// as production. This value is not a real credential: it only exists for
// the lifetime of the test process.
process.env.JWT_SECRET = "test-only-jwt-secret-not-for-production-use";

// src/app.js reads CLIENT_URL for CORS. A harmless non-production origin
// keeps CORS active without pointing at a real deployment.
process.env.CLIENT_URL = "http://localhost:4173";
