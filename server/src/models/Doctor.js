const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      required: true,
      index: true,
    },
    qualification: {
      type: String,
      required: [true, "Qualification is required."],
      trim: true,
      maxlength: 150,
    },
    experienceYears: {
      type: Number,
      required: true,
      min: [0, "Experience years must be 0 or greater."],
      default: 0,
    },
    consultationFee: {
      type: Number,
      required: true,
      min: [0, "Consultation fee must be 0 or greater."],
      default: 500,
    },
    profilePhoto: {
      type: String,
      default: "/images/default-doctor.svg",
      trim: true,
    },
    profilePhotoPublicId: {
      type: String,
      default: null,
    },
    bio: {
      type: String,
      default: "",
      trim: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
      required: true,
    },
    legacyId: {
      type: Number,
      default: null,
      index: { sparse: true },
    },
  },
  {
    timestamps: true,
    collection: "doctors",
  }
);

const Doctor = mongoose.model("Doctor", doctorSchema);
module.exports = Doctor;
