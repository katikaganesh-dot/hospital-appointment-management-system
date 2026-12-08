const mongoose = require("mongoose");

const STATUS_PENDING = "Pending";
const STATUS_CONFIRMED = "Confirmed";
const STATUS_REJECTED = "Rejected";
const STATUS_CANCELLED = "Cancelled";
const STATUS_COMPLETED = "Completed";

const ACTIVE_SLOT_STATUSES = [
  STATUS_PENDING,
  STATUS_CONFIRMED,
  STATUS_COMPLETED,
];

const ALL_STATUSES = [
  STATUS_PENDING,
  STATUS_CONFIRMED,
  STATUS_REJECTED,
  STATUS_CANCELLED,
  STATUS_COMPLETED,
];

const appointmentSchema = new mongoose.Schema(
  {
    appointmentCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 24,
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
    appointmentDate: {
      type: String,
      required: true, // YYYY-MM-DD
      index: true,
    },
    appointmentTime: {
      type: String,
      required: true, // HH:mm
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 1000,
    },
    doctorNotes: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ALL_STATUSES,
      default: STATUS_PENDING,
      required: true,
      index: true,
    },
    bookingDate: {
      type: Date,
      default: Date.now,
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
  }
);

appointmentSchema.index({ doctor: 1, appointmentDate: 1, appointmentTime: 1 });
appointmentSchema.index(
  { doctor: 1, appointmentDate: 1, appointmentTime: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_SLOT_STATUSES },
    },
    name: "uq_active_doctor_slot",
  }
);

const Appointment = mongoose.model("Appointment", appointmentSchema);

Appointment.STATUS_PENDING = STATUS_PENDING;
Appointment.STATUS_CONFIRMED = STATUS_CONFIRMED;
Appointment.STATUS_REJECTED = STATUS_REJECTED;
Appointment.STATUS_CANCELLED = STATUS_CANCELLED;
Appointment.STATUS_COMPLETED = STATUS_COMPLETED;
Appointment.ACTIVE_SLOT_STATUSES = ACTIVE_SLOT_STATUSES;
Appointment.ALL_STATUSES = ALL_STATUSES;

module.exports = Appointment;
