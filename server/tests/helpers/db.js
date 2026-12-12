import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

let mongoServer = null;

/**
 * Start an in-memory MongoDB and connect Mongoose to it.
 *
 * The URI comes solely from mongodb-memory-server. It is never derived from
 * MONGODB_URI, so the suite cannot touch the real database even if a
 * developer .env happens to be present on the machine.
 */
export const connectTestDb = async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
};

/** Remove every document from every collection (called before each test). */
export const clearTestDb = async () => {
  const { collections } = mongoose.connection;
  await Promise.all(
    Object.values(collections).map((collection) => collection.deleteMany())
  );
};

/** Disconnect Mongoose and stop the in-memory mongod process. */
export const disconnectTestDb = async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
};
