import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";

const REQUIRED_ENV_VARS = ["MONGODB_URI", "CLIENT_URL", "JWT_SECRET"];
const MIN_JWT_SECRET_LENGTH = 32;

const validateEnv = () => {
  const missing = REQUIRED_ENV_VARS.filter(
    (name) => !process.env[name]?.trim()
  );
  if (missing.length > 0) {
    console.error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
    process.exit(1);
  }

  if (process.env.JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
    console.error(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`
    );
    process.exit(1);
  }
};

validateEnv();

const start = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const port = process.env.PORT || 5000;
    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  }
};

start();
