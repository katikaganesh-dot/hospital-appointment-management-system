const mongoose = require("mongoose");

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Department name is required."],
      unique: true,
      trim: true,
      minlength: [2, "Department name must be at least 2 characters."],
      maxlength: [100, "Department name cannot exceed 100 characters."],
    },
    code: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 20,
      default: "",
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500,
    },
    iconClass: {
      type: String,
      default: "bi-heart-pulse",
      trim: true,
      maxlength: 60,
    },
    headDoctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      default: null,
    },
    isActive: {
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
    collection: "departments",
  }
);

const Department = mongoose.model("Department", departmentSchema);
module.exports = Department;
