const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { v2: cloudinary } = require("cloudinary");

function configureCloudinary(config) {
  if (!config.cloudinaryEnabled) {
    return false;
  }
  cloudinary.config({
    cloud_name: config.cloudinaryCloudName,
    api_key: config.cloudinaryApiKey,
    api_secret: config.cloudinaryApiSecret,
  });
  return true;
}

/**
 * Upload a multer memory file either to Cloudinary (when configured)
 * or to the local server/uploads/doctors directory as a safe fallback.
 */
async function uploadDoctorImage(file, config) {
  if (!file) return null;

  if (config.cloudinaryEnabled) {
    configureCloudinary(config);
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "medicare-plus/doctors",
          resource_type: "image",
          transformation: [
            { width: 512, height: 512, crop: "fill", gravity: "face" },
          ],
        },
        (error, result) => {
          if (error) return reject(error);
          return resolve({
            url: result.secure_url,
            publicId: result.public_id,
          });
        }
      );
      stream.end(file.buffer);
    });
  }

  fs.mkdirSync(config.localUploadDir, { recursive: true });
  const ext = path.extname(file.originalname || "").slice(1).toLowerCase() || "png";
  const filename = `doc_${crypto.randomBytes(6).toString("hex")}.${ext}`;
  const destPath = path.join(config.localUploadDir, filename);
  await fs.promises.writeFile(destPath, file.buffer);
  return {
    url: `/uploads/doctors/${filename}`,
    publicId: null,
  };
}

async function deleteCloudinaryImage(publicId, config) {
  if (!publicId || !config.cloudinaryEnabled) return;
  try {
    configureCloudinary(config);
    await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.warn("Cloudinary delete skipped:", err.message);
  }
}

module.exports = {
  configureCloudinary,
  uploadDoctorImage,
  deleteCloudinaryImage,
};
