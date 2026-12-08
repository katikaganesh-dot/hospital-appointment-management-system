const path = require("path");
const multer = require("multer");

function createUploadMiddleware(config) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxUploadBytes },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").slice(1).toLowerCase();
      if (!ext || !config.allowedImageExtensions.has(ext)) {
        return cb(
          new Error(
            "Unsupported image format. Use PNG, JPG, JPEG, WEBP, or SVG."
          )
        );
      }
      return cb(null, true);
    },
  }).single("profilePhoto");

  return (req, res, next) => {
    upload(req, res, (err) => {
      if (err) {
        const message =
          err.code === "LIMIT_FILE_SIZE"
            ? "Profile photo must be 2 MB or smaller."
            : err.message || "Invalid file upload.";
        return res.status(400).json({ success: false, message });
      }
      return next();
    });
  };
}

module.exports = {
  createUploadMiddleware,
};
