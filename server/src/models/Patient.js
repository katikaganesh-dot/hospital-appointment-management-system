const mongoose = require("mongoose");

const patientSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    dateOfBirth: {
      type: String,
      required: true, // YYYY-MM-DD
    },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other"],
      required: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    bloodGroup: {
      type: String,
      default: null,
      trim: true,
      maxlength: 10,
    },
    emergencyContact: {
      type: String,
      default: null,
      trim: true,
      maxlength: 20,
    },
    legacyId: {
      type: Number,
      default: null,
      index: { sparse: true },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

patientSchema.virtual("age").get(function computeAge() {
  if (!this.dateOfBirth) return 0;
  const [year, month, day] = String(this.dateOfBirth)
    .slice(0, 10)
    .split("-")
    .map(Number);
  if (!year || !month || !day) return 0;
  const today = new Date();
  let age = today.getFullYear() - year;
  const mDiff = today.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < day)) {
    age -= 1;
  }
  return age;
});

const Patient = mongoose.model("Patient", patientSchema);
module.exports = Patient;
