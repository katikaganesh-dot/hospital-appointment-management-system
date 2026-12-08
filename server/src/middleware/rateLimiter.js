const rateLimit = require("express-rate-limit");

function createRateLimiter(config, { windowMs = 60 * 1000, max }) {
  if (!config.rateLimitEnabled) {
    return (_req, _res, next) => next();
  }
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message:
          "Too many requests received from your connection. Please wait a minute and try again.",
      });
    },
  });
}

module.exports = {
  createRateLimiter,
};
