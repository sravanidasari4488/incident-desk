import { createError } from "./errors.js";

const requireTrimmedString = (value, message) => {
  if (typeof value !== "string" || !value.trim()) {
    throw createError(400, message);
  }
  return value.trim();
};

export { requireTrimmedString };
