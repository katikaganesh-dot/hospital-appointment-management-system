const mongoose = require("mongoose");

mongoose.set("strictQuery", true);

let connectingPromise = null;

/**
 * Connect to MongoDB Atlas (or configured MONGODB_URI) via Mongoose ODM.
 * Caches in-flight connections so concurrent serverless requests reuse one pool.
 */
async function connectDatabase(mongodbUri) {
  if (!mongodbUri || !String(mongodbUri).trim()) {
    throw new Error(
      "MONGODB_URI is required to connect to MongoDB Atlas. Check server/.env or Vercel Environment Variables."
    );
  }
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectingPromise) {
    connectingPromise = mongoose
      .connect(mongodbUri, {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: 10,
      })
      .finally(() => {
        connectingPromise = null;
      });
  }

  await connectingPromise;
  return mongoose.connection;
}

async function disconnectDatabase() {
  connectingPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
};
