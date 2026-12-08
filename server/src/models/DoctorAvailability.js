const mongoose = require("mongoose");

const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const doctorAvailabilitySchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6, // 0=Monday .. 6=Sunday
    },
    startTime: {
      type: String,
      required: true, // HH:mm
    },
    endTime: {
      type: String,
      required: true, // HH:mm
    },
    slotDurationMinutes: {
      type: Number,
      enum: [15, 20, 30, 45, 60],
      default: 30,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  {
    timestamps: true,
    collection: "doctor_availabilities",
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

doctorAvailabilitySchema.index({ doctor: 1, dayOfWeek: 1 }, { unique: true });

doctorAvailabilitySchema.virtual("dayName").get(function computeDayName() {
  return DAY_NAMES[this.dayOfWeek] || "";
});

const DoctorAvailability = mongoose.model(
  "DoctorAvailability",
  doctorAvailabilitySchema
);
DoctorAvailability.DAY_NAMES = DAY_NAMES;

module.exports = DoctorAvailability;
