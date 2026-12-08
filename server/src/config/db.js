const mongoose = require("mongoose");

mongoose.set("strictQuery", true);

/**
 * Connect to MongoDB Atlas (or configured MONGODB_URI) via Mongoose ODM.
 */
async function connectDatabase(mongodbUri) {
  if (!mongodbUri || !String(mongodbUri).trim()) {
    throw new Error(
      "MONGODB_URI is required to connect to MongoDB Atlas. Check server/.env."
    );
  }
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(mongodbUri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 10,
  });

  return mongoose.connection;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
};
