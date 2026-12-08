const mongoose = require("mongoose");

const PAYMENT_STATUSES = ["Pending", "Paid", "Failed", "Refunded"];
const PAYMENT_METHODS = ["Cash", "Card", "UPI", "NetBanking", "Insurance"];

const paymentSchema = new mongoose.Schema(
  {
    paymentCode: {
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
    amount: {
      type: Number,
      required: true,
      min: [0, "Payment amount must be 0 or greater."],
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      maxlength: 6,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: "UPI",
      required: true,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "Pending",
      required: true,
      index: true,
    },
    transactionRef: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    paidAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  {
    timestamps: true,
    collection: "payments",
  }
);

const Payment = mongoose.model("Payment", paymentSchema);
Payment.PAYMENT_STATUSES = PAYMENT_STATUSES;
Payment.PAYMENT_METHODS = PAYMENT_METHODS;

module.exports = Payment;
