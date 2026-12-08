const mongoose = require("mongoose");

const RECORD_TYPES = [
  "Consultation Note",
  "Lab Report",
  "Diagnosis",
  "Vital Signs",
  "Discharge Summary",
  "Other",
];

const medicalRecordSchema = new mongoose.Schema(
  {
    recordCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 28,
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
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
      index: true,
    },
    recordType: {
      type: String,
      enum: RECORD_TYPES,
      default: "Consultation Note",
      required: true,
    },
    title: {
      type: String,
      required: [true, "Record title is required."],
      trim: true,
      minlength: [2, "Title must be at least 2 characters."],
      maxlength: [200, "Title cannot exceed 200 characters."],
    },
    summary: {
      type: String,
      required: [true, "Clinical summary is required."],
      trim: true,
      minlength: [3, "Summary must be at least 3 characters."],
      maxlength: [2000, "Summary cannot exceed 2000 characters."],
    },
    vitals: {
      bloodPressure: { type: String, trim: true, default: "" },
      heartRateBpm: { type: Number, min: 20, max: 260, default: null },
      temperatureC: { type: Number, min: 30, max: 45, default: null },
      weightKg: { type: Number, min: 1, max: 400, default: null },
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "medical_records",
  }
);

const MedicalRecord = mongoose.model("MedicalRecord", medicalRecordSchema);
MedicalRecord.RECORD_TYPES = RECORD_TYPES;

module.exports = MedicalRecord;
