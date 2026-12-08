const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");

const { getConfig } = require("./config");
const { createPublicRouter } = require("./routes/public");
const { createAuthRouter } = require("./routes/auth");
const { createPatientRouter } = require("./routes/patient");
const { createDoctorRouter } = require("./routes/doctor");
const { createAdminRouter } = require("./routes/admin");

function createApp(envOverride) {
  const config = getConfig(envOverride);
  const app = express();
  app.locals.config = config;

  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const host = req.headers["x-forwarded-host"] || req.headers.host;
      if (!origin) return callback(null, { origin: true, credentials: true });
      if (config.allowedOrigins.includes("*")) {
        return callback(null, { origin: true, credentials: true });
      }
      if (config.allowedOrigins.includes(origin)) {
        return callback(null, { origin: true, credentials: true });
      }
      if (host && (origin === `https://${host}` || origin === `http://${host}`)) {
        return callback(null, { origin: true, credentials: true });
      }
      return callback(new Error("Origin not allowed by CORS"));
    })
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));

  // Serve fallback doctor images & local uploads
  app.use(
    "/images",
    express.static(path.join(config.serverRoot, "public", "images"))
  );
  app.use("/uploads/doctors", express.static(config.localUploadDir));

  // Root /health shortcut for cloud load balancers (Render)
  app.get("/health", (_req, res) => {
    res.redirect("/api/health");
  });

  // REST API Routes
  app.use("/api", createPublicRouter(config));
  app.use("/api/auth", createAuthRouter(config));
  app.use("/api/patient", createPatientRouter(config));
  app.use("/api/doctor", createDoctorRouter(config));
  app.use("/api/admin", createAdminRouter(config));

  // 404 Handler
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      message: "API endpoint not found.",
    });
  });

  // Global Error Handler (with Mongoose Validation / Cast / Duplicate Key handling)
  app.use((err, _req, res, _next) => {
    if (!config.isTest) {
      console.error("Server error:", err);
    }

    if (err.name === "ValidationError") {
      const messages = Object.values(err.errors || {}).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: messages[0] || "Validation error.",
        errors: messages,
      });
    }

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: `Invalid identifier for field '${err.path}'.`,
      });
    }

    if (err.code === 11000) {
      const dupFields = Object.keys(err.keyValue || {});
      return res.status(409).json({
        success: false,
        message: `Duplicate value for ${dupFields.join(", ") || "unique field"}.`,
      });
    }

    const statusCode = err.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message:
        err.message === "Origin not allowed by CORS"
          ? "CORS policy blocked this origin."
          : err.message || "An unexpected server error occurred.",
    });
  });

  return { app, config };
}

module.exports = {
  createApp,
};
