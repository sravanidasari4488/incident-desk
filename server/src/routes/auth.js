import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import User from "../models/User.js";
import { createError } from "../utils/errors.js";
import { requireTrimmedString } from "../utils/strings.js";

const router = Router();

const DEFAULT_AUTH_RATE_LIMIT = 10;

// Requests allowed per IP per 15-minute window across login + register.
// Read per request so AUTH_RATE_LIMIT_MAX is honoured without a restart;
// anything unset, unparseable or non-positive falls back to the default.
const getAuthRateLimit = () => {
  const parsed = Number.parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10);
  return Number.isInteger(parsed) && parsed > 0
    ? parsed
    : DEFAULT_AUTH_RATE_LIMIT;
};

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: () => getAuthRateLimit(),
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      message: "Too many authentication attempts. Please try again later.",
    });
  },
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const toPublicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
});

const signToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "1d" });

const validateEmailAndPassword = (email, password) => {
  if (typeof email !== "string" || typeof password !== "string") {
    throw createError(400, "Email and password must be text");
  }
  
  if (!email || !password) {
    throw createError(400, "Email and password are required");
  }

  if (!EMAIL_REGEX.test(email)) {
    throw createError(400, "Invalid email format");
  }

  if (password.length < 8) {
    throw createError(400, "Password must be at least 8 characters");
  }
};

router.post("/register", authLimiter, async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};

    const trimmedName = requireTrimmedString(name, "Name is required");

    validateEmailAndPassword(email, password);

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
      throw createError(409, "Email already registered");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      passwordHash,
    });

    const token = signToken(user._id);

    res.status(201).json({
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    if (err.code === 11000) {
      return next(createError(409, "Email already registered"));
    }
    next(err);
  }
});

router.post("/login", authLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};

    validateEmailAndPassword(email, password);

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      throw createError(401, "Invalid email or password");
    }

    const match = await bcrypt.compare(password, user.passwordHash);

    if (!match) {
      throw createError(401, "Invalid email or password");
    }

    const token = signToken(user._id);

    res.json({
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
