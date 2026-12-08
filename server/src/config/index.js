const path = require("path");
const dotenv = require("dotenv");

const serverRoot = path.resolve(__dirname, "..", "..");
dotenv.config({ path: path.join(serverRoot, ".env") });

const DEV_JWT_FALLBACK = "dev-jwt-secret-change-me-in-production";

function resolveMongoUri(isTest) {
  const uri = isTest
    ? process.env.TEST_MONGODB_URI || process.env.MONGODB_URI
    : process.env.MONGODB_URI;

  if (!uri || !String(uri).trim()) {
    throw new Error(
      isTest
        ? "TEST_MONGODB_URI or MONGODB_URI environment variable must be set in server/.env to run database tests."
        : "MONGODB_URI environment variable must be set in server/.env (MongoDB Atlas connection string)."
    );
  }
  return String(uri).trim();
}

function getConfig(envOverride) {
  const env = envOverride || process.env.NODE_ENV || "development";
  const isProd = env === "production";
  const isTest = env === "testing" || env === "test";

  const jwtSecret = process.env.JWT_SECRET || DEV_JWT_FALLBACK;
  if (isProd && jwtSecret === DEV_JWT_FALLBACK) {
    throw new Error(
      "JWT_SECRET environment variable must be set to a strong random value in production."
    );
  }

  const clientOriginRaw = process.env.CLIENT_ORIGIN || "http://localhost:5173";
  const allowedOrigins = clientOriginRaw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  for (const vercelHost of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (vercelHost && String(vercelHost).trim()) {
      const origin = `https://${String(vercelHost).trim().replace(/^https?:\/\//, "")}`;
      if (!allowedOrigins.includes(origin)) {
        allowedOrigins.push(origin);
      }
    }
  }

  return {
    env,
    isProd,
    isTest,
    serverRoot,
    port: parseInt(process.env.PORT || "5000", 10),
    get mongodbUri() {
      return resolveMongoUri(isTest);
    },
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    allowedOrigins,

    // Cloudinary
    cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || "",
    cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || "",
    cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || "",
    cloudinaryEnabled: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    ),

    // Local Upload Fallback
    localUploadDir: path.join(serverRoot, "uploads", "doctors"),
    maxUploadBytes: 2 * 1024 * 1024,
    allowedImageExtensions: new Set(["png", "jpg", "jpeg", "webp", "svg"]),

    // Rate Limit & Pagination
    rateLimitEnabled: isTest
      ? false
      : (process.env.RATELIMIT_ENABLED || "true").toLowerCase() === "true",
    itemsPerPage: 8,

    // Hospital Branding
    hospitalName: process.env.HOSPITAL_NAME || "MediCare Plus Hospital",
    hospitalEmail: process.env.HOSPITAL_EMAIL || "care@medicarehospital.local",
    hospitalPhone: process.env.HOSPITAL_PHONE || "+91 80 4123 9000",
    hospitalAddress:
      process.env.HOSPITAL_ADDRESS ||
      "100 Health Avenue, Tech Park Road, Bengaluru 560001",

    // Mail
    mailServer: process.env.MAIL_SERVER || "smtp.gmail.com",
    mailPort: parseInt(process.env.MAIL_PORT || "587", 10),
    mailUseTls: (process.env.MAIL_USE_TLS || "true").toLowerCase() === "true",
    mailUsername: process.env.MAIL_USERNAME || "",
    mailPassword: process.env.MAIL_PASSWORD || "",
    mailDefaultSender:
      process.env.MAIL_DEFAULT_SENDER || "noreply@medicarehospital.local",
    mailSuppressSend:
      isTest ||
      (process.env.MAIL_SUPPRESS_SEND || "true").toLowerCase() === "true" ||
      !process.env.MAIL_USERNAME,
  };
}

module.exports = {
  DEV_JWT_FALLBACK,
  resolveMongoUri,
  getConfig,
};
