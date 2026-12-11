import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";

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
