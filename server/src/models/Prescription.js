const mongoose = require("mongoose");

const medicationItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Medication name is required."],
      trim: true,
      maxlength: 120,
    },
    dosage: {
      type: String,
      required: [true, "Medication dosage is required."],
      trim: true,
      maxlength: 60,
    },
    frequency: {
      type: String,
      required: [true, "Medication frequency is required."],
      trim: true,
      maxlength: 80,
    },
    durationDays: {
      type: Number,
      required: true,
      min: [1, "Duration must be at least 1 day."],
      max: [365, "Duration cannot exceed 365 days."],
      default: 5,
    },
    instructions: {
      type: String,
      trim: true,
      maxlength: 250,
      default: "",
    },
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    prescriptionCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 28,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      unique: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
      index: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
      index: true,
    },
    diagnosis: {
      type: String,
      required: [true, "Diagnosis is required."],
      trim: true,
      minlength: [2, "Diagnosis must be at least 2 characters."],
      maxlength: [500, "Diagnosis cannot exceed 500 characters."],
    },
    medications: {
      type: [medicationItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1,
        message: "At least one medication is required in a prescription.",
      },
    },
    advice: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    followUpDate: {
      type: String,
      default: null,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "prescriptions",
  }
);

const Prescription = mongoose.model("Prescription", prescriptionSchema);
module.exports = Prescription;
