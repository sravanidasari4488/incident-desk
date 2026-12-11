import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const router = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const createError = (status, message) => {
  const err = new Error(message);
  err.status = status;
  return err;
};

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

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};

    if (!name || !String(name).trim()) {
      throw createError(400, "Name is required");
    }

    validateEmailAndPassword(email, password);

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
      throw createError(409, "Email already registered");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: String(name).trim(),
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

router.post("/login", async (req, res, next) => {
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
