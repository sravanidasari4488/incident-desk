import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import incidentRoutes from "./routes/incidents.js";
import { createError } from "./utils/errors.js";

const app = express();

app.use(helmet());
app.use(express.json());
app.use(
  cors({
    origin: process.env.CLIENT_URL,
  })
);

app.get("/api/health", (_req, res) => {
  // readyState: 1 = connected. Anything else (disconnected, connecting,
  // disconnecting) means the API cannot serve database-backed requests.
  if (mongoose.connection.readyState === 1) {
    return res.json({ status: "ok", database: "connected" });
  }
  return res
    .status(503)
    .json({ status: "degraded", database: "disconnected" });
});

app.use("/api/auth", authRoutes);
app.use("/api/incidents", incidentRoutes);

app.use((_req, _res, next) => {
  next(createError(404, "Not Found"));
});

app.use((err, _req, res, _next) => {
  console.error(err);

  if (err.name === "ValidationError") {
    const fieldMessages = err.errors
      ? Object.values(err.errors)
          .map((fieldError) => fieldError.message)
          .filter(Boolean)
          .join(", ")
      : "";
    return res
      .status(400)
      .json({ message: fieldMessages || "Validation failed" });
  }

  if (err.name === "CastError") {
    const message = err.path
      ? `Invalid value for '${err.path}'`
      : "Invalid value";
    return res.status(400).json({ message });
  }

  const status = err.status || err.statusCode || 500;
  const message =
    status >= 500 ? "Internal Server Error" : err.message || "Internal Server Error";
  res.status(status).json({ message });
});

export default app;