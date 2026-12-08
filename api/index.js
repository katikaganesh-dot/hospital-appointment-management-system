const { createApp } = require("../server/src/app");
const { connectDatabase } = require("../server/src/config/db");

let cachedApp = null;
let cachedConfig = null;

module.exports = async function handler(req, res) {
  try {
    if (!cachedApp || !cachedConfig) {
      const created = createApp();
      cachedApp = created.app;
      cachedConfig = created.config;
    }

    await connectDatabase(cachedConfig.mongodbUri);
    return cachedApp(req, res);
  } catch (err) {
    console.error("Vercel API error:", err);
    return res.status(500).json({
      success: false,
      message:
        err?.message ||
        "Server initialization error. Verify MONGODB_URI and JWT_SECRET in Vercel Environment Variables.",
    });
  }
};
