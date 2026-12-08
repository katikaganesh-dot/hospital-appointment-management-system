const express = require("express");
const mongoose = require("mongoose");
const {
  User,
  Department,
  Doctor,
  Appointment,
  Prescription,
  MedicalRecord,
  Payment,
} = require("../models");
const { createAuthMiddleware } = require("../middleware/auth");
const { createRateLimiter } = require("../middleware/rateLimiter");
const {
  generatePrefixedCode,
  generateAppointmentCode,
  generateTimeSlotsForDate,
  parseDateOnly,
  parseTimeStr,
  toLocalIsoDate,
} = require("../utils/slots");
const {
  isValidPhone,
  validatePasswordStrength,
} = require("../utils/validators");
const { sendAppointmentNotification } = require("../utils/mailer");

function mapDoctorAlias(apptOrDoc) {
  if (!apptOrDoc) return apptOrDoc;
  if (apptOrDoc.doctor && apptOrDoc.doctor.department) {
    apptOrDoc.doctor.specialization = apptOrDoc.doctor.department;
  } else if (apptOrDoc.department) {
    apptOrDoc.specialization = apptOrDoc.department;
  }
  return apptOrDoc;
}

function createPatientRouter(config) {
  const router = express.Router();
  const { authenticate, roleRequired } = createAuthMiddleware(config);
  const bookingLimiter = createRateLimiter(config, { max: 20 });

  router.use(authenticate, roleRequired("patient"));

  router.get("/dashboard", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      if (!patient) {
        return res
          .status(404)
          .json({ success: false, message: "Patient profile not found." });
      }

      const today = toLocalIsoDate();
      const allApptsRaw = await Appointment.find({ patient: patient._id })
        .populate({
          path: "doctor",
          populate: [
            { path: "user", select: "fullName email phone" },
            { path: "department", select: "name code iconClass" },
          ],
        })
        .sort({ appointmentDate: -1, appointmentTime: -1 })
        .lean();

      const allAppts = allApptsRaw.map(mapDoctorAlias);

      const upcomingAppointments = allAppts
        .filter(
          (a) =>
            a.appointmentDate >= today &&
            (a.status === Appointment.STATUS_PENDING ||
              a.status === Appointment.STATUS_CONFIRMED)
        )
        .sort((a, b) =>
          a.appointmentDate !== b.appointmentDate
            ? a.appointmentDate.localeCompare(b.appointmentDate)
            : a.appointmentTime.localeCompare(b.appointmentTime)
        );

      const historyAppointments = allAppts.filter(
        (a) =>
          a.appointmentDate < today ||
          [
            Appointment.STATUS_COMPLETED,
            Appointment.STATUS_CANCELLED,
            Appointment.STATUS_REJECTED,
          ].includes(a.status)
      );

      const [
        activeUsers,
        departments,
        prescriptionsCount,
        recordsCount,
        pendingPaymentsCount,
      ] = await Promise.all([
        User.find({ role: "doctor", isActive: true }).select("_id").lean(),
        Department.find({ isActive: true }).sort({ name: 1 }).lean(),
        Prescription.countDocuments({ patient: patient._id }),
        MedicalRecord.countDocuments({ patient: patient._id }),
        Payment.countDocuments({ patient: patient._id, status: "Pending" }),
      ]);

      const availableDoctorsRaw = await Doctor.find({
        isAvailable: true,
        user: { $in: activeUsers.map((u) => u._id) },
      })
        .populate("user", "fullName email phone")
        .populate("department", "name code iconClass")
        .sort({ experienceYears: -1 })
        .limit(6)
        .lean();

      const stats = {
        total: allAppts.length,
        upcoming: upcomingAppointments.length,
        pending: allAppts.filter((a) => a.status === Appointment.STATUS_PENDING)
          .length,
        confirmed: allAppts.filter(
          (a) => a.status === Appointment.STATUS_CONFIRMED
        ).length,
        completed: allAppts.filter(
          (a) => a.status === Appointment.STATUS_COMPLETED
        ).length,
        cancelled: allAppts.filter(
          (a) => a.status === Appointment.STATUS_CANCELLED
        ).length,
        rejected: allAppts.filter(
          (a) => a.status === Appointment.STATUS_REJECTED
        ).length,
        prescriptionsCount,
        recordsCount,
        pendingPaymentsCount,
      };

      return res.json({
        success: true,
        data: {
          patient,
          stats,
          upcomingAppointments: upcomingAppointments.slice(0, 6),
          historyAppointments: historyAppointments.slice(0, 6),
          availableDoctors: availableDoctorsRaw.map(mapDoctorAlias),
          departments,
          specializations: departments,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/appointments", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      const statusFilter = String(req.query.status || "all").trim();
      const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
      const limit = Math.max(
        1,
        Math.min(
          50,
          parseInt(req.query.limit || String(config.itemsPerPage), 10) ||
            config.itemsPerPage
        )
      );

      const filter = { patient: patient._id };
      if (statusFilter === "upcoming") {
        filter.appointmentDate = { $gte: toLocalIsoDate() };
        filter.status = {
          $in: [Appointment.STATUS_PENDING, Appointment.STATUS_CONFIRMED],
        };
      } else if (Appointment.ALL_STATUSES.includes(statusFilter)) {
        filter.status = statusFilter;
      }

      const [total, appointmentsRaw] = await Promise.all([
        Appointment.countDocuments(filter),
        Appointment.find(filter)
          .populate({
            path: "doctor",
            populate: [
              { path: "user", select: "fullName email phone" },
              { path: "department", select: "name code iconClass" },
            ],
          })
          .sort({ appointmentDate: -1, appointmentTime: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
      ]);

      const apptIds = appointmentsRaw.map((a) => a._id);
      const payments =
        apptIds.length > 0
          ? await Payment.find({ appointment: { $in: apptIds } }).lean()
          : [];
      const paymentMap = new Map(
        payments.map((p) => [String(p.appointment), p])
      );

      const appointments = appointmentsRaw.map((a) => ({
        ...mapDoctorAlias(a),
        payment: paymentMap.get(String(a._id)) || null,
      }));

      return res.json({
        success: true,
        data: {
          appointments,
          pagination: {
            page,
            limit,
            total,
            pages: Math.ceil(total / limit),
          },
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/appointments", bookingLimiter, async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      const doctorId = String(req.body.doctorId || "").trim();
      const apptDateStr = String(req.body.appointmentDate || "").trim();
      const apptTimeStr = String(req.body.appointmentTime || "").trim();
      const reason = String(req.body.reason || "").trim();
      const paymentMethod = Payment.PAYMENT_METHODS.includes(
        req.body.paymentMethod
      )
        ? req.body.paymentMethod
        : "UPI";

      if (!mongoose.Types.ObjectId.isValid(doctorId)) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }

      const doctor = await Doctor.findById(doctorId).populate(
        "user",
        "fullName isActive"
      );
      if (!doctor || !doctor.user || !doctor.user.isActive) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }
      if (!doctor.isAvailable) {
        return res.status(400).json({
          success: false,
          message: "This doctor is currently unavailable for new bookings.",
        });
      }

      if (!apptDateStr || !apptTimeStr) {
        return res.status(400).json({
          success: false,
          message:
            "Please select both an appointment date and an available time slot.",
        });
      }

      const parsedDate = parseDateOnly(apptDateStr);
      const parsedTime = parseTimeStr(apptTimeStr);
      if (!parsedDate || !parsedTime) {
        return res.status(400).json({
          success: false,
          message: "Invalid appointment date or time format.",
        });
      }

      const now = new Date();
      const todayIso = toLocalIsoDate(now);
      if (parsedDate.iso < todayIso) {
        return res.status(400).json({
          success: false,
          message: "You cannot book an appointment in the past.",
        });
      }

      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      if (
        parsedDate.iso === todayIso &&
        parsedTime.totalMinutes <= nowMinutes
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Selected time slot has already passed. Please choose a future slot.",
        });
      }

      if (reason.length < 5 || reason.length > 1000) {
        return res.status(400).json({
          success: false,
          message:
            "Please describe the reason for your visit (5-1000 characters).",
        });
      }

      const validSlots = await generateTimeSlotsForDate(
        doctor._id,
        parsedDate.iso
      );
      const matchingSlot = validSlots.find((s) => s.time === parsedTime.hhmm);
      if (!matchingSlot) {
        return res.status(400).json({
          success: false,
          message:
            "The selected time slot is outside the doctor's consultation hours.",
        });
      }

      const existingDoctorSlot = await Appointment.findOne({
        doctor: doctor._id,
        appointmentDate: parsedDate.iso,
        appointmentTime: parsedTime.hhmm,
        status: { $in: Appointment.ACTIVE_SLOT_STATUSES },
      });
      if (existingDoctorSlot) {
        return res.status(409).json({
          success: false,
          message:
            "Sorry, that time slot was just booked by another patient. Please pick another slot.",
        });
      }

      const existingPatientSlot = await Appointment.findOne({
        patient: patient._id,
        appointmentDate: parsedDate.iso,
        appointmentTime: parsedTime.hhmm,
        status: { $in: Appointment.ACTIVE_SLOT_STATUSES },
      });
      if (existingPatientSlot) {
        return res.status(409).json({
          success: false,
          message:
            "You already have another active appointment scheduled at that exact date and time.",
        });
      }

      let created;
      try {
        created = await Appointment.create({
          appointmentCode: generateAppointmentCode(),
          patient: patient._id,
          doctor: doctor._id,
          appointmentDate: parsedDate.iso,
          appointmentTime: parsedTime.hhmm,
          reason,
          status: Appointment.STATUS_PENDING,
        });
      } catch (err) {
        if (err.code === 11000) {
          return res.status(409).json({
            success: false,
            message:
              "Sorry, that time slot was just booked by another patient. Please pick another slot.",
          });
        }
        throw err;
      }

      const payment = await Payment.create({
        paymentCode: generatePrefixedCode("PAY"),
        appointment: created._id,
        patient: patient._id,
        doctor: doctor._id,
        amount: Number(doctor.consultationFee || 0),
        currency: "INR",
        paymentMethod,
        status: "Pending",
        notes: `Consultation fee for ${created.appointmentCode}`,
      });

      const populated = await Appointment.findById(created._id)
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email phone" },
        })
        .populate({
          path: "doctor",
          populate: [
            { path: "user", select: "fullName email phone" },
            { path: "department", select: "name code" },
          ],
        })
        .lean();

      await sendAppointmentNotification(config, populated, "booked");

      return res.status(201).json({
        success: true,
        message: `Appointment ${created.appointmentCode} booked successfully and is pending doctor confirmation.`,
        data: {
          appointment: mapDoctorAlias(populated),
          payment,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/appointments/:id/cancel", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }

      const appt = await Appointment.findById(req.params.id)
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email phone" },
        })
        .populate({
          path: "doctor",
          populate: [
            { path: "user", select: "fullName email phone" },
            { path: "department", select: "name code" },
          ],
        });

      if (!appt) {
        return res
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }

      if (String(appt.patient._id) !== String(patient._id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to cancel this appointment.",
        });
      }

      if (appt.status === Appointment.STATUS_COMPLETED) {
        return res.status(400).json({
          success: false,
          message: "Completed appointments cannot be cancelled.",
        });
      }

      if (
        appt.status === Appointment.STATUS_CANCELLED ||
        appt.status === Appointment.STATUS_REJECTED
      ) {
        return res.status(400).json({
          success: false,
          message: `Appointment is already ${appt.status.toLowerCase()}.`,
        });
      }

      appt.status = Appointment.STATUS_CANCELLED;
      await appt.save();

      // If payment was paid, mark refunded; if pending, mark failed/voided
      const linkedPayment = await Payment.findOne({ appointment: appt._id });
      if (linkedPayment) {
        if (linkedPayment.status === "Paid") {
          linkedPayment.status = "Refunded";
          linkedPayment.notes = "Auto-refunded after patient cancellation.";
          await linkedPayment.save();
        } else if (linkedPayment.status === "Pending") {
          linkedPayment.status = "Failed";
          linkedPayment.notes = "Cancelled before payment completion.";
          await linkedPayment.save();
        }
      }

      await sendAppointmentNotification(config, appt, "cancelled");

      return res.json({
        success: true,
        message: `Appointment ${appt.appointmentCode} has been cancelled.`,
        data: { appointment: appt },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/appointments/:id/receipt", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }

      const apptRaw = await Appointment.findById(req.params.id)
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email phone" },
        })
        .populate({
          path: "doctor",
          populate: [
            { path: "user", select: "fullName email phone" },
            { path: "department", select: "name code" },
          ],
        })
        .lean();

      if (!apptRaw) {
        return res
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }

      if (String(apptRaw.patient._id) !== String(patient._id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to view this receipt.",
        });
      }

      const payment = await Payment.findOne({
        appointment: apptRaw._id,
      }).lean();

      return res.json({
        success: true,
        data: {
          appointment: mapDoctorAlias(apptRaw),
          payment,
          hospital: {
            name: config.hospitalName,
            email: config.hospitalEmail,
            phone: config.hospitalPhone,
            address: config.hospitalAddress,
          },
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // Patient Prescriptions (Read)
  router.get("/prescriptions", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      const prescriptions = await Prescription.find({ patient: patient._id })
        .populate("appointment", "appointmentCode appointmentDate appointmentTime")
        .populate({
          path: "doctor",
          populate: [
            { path: "user", select: "fullName email" },
            { path: "department", select: "name" },
          ],
        })
        .sort({ issuedAt: -1 })
        .lean();

      return res.json({
        success: true,
        data: { prescriptions },
      });
    } catch (err) {
      return next(err);
    }
  });

  // Patient Medical Records (Read)
  router.get("/medical-records", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      const records = await MedicalRecord.find({ patient: patient._id })
        .populate("appointment", "appointmentCode appointmentDate")
        .populate({
          path: "doctor",
          populate: [
            { path: "user", select: "fullName" },
            { path: "department", select: "name" },
          ],
        })
        .sort({ recordedAt: -1 })
        .lean();

      return res.json({
        success: true,
        data: { records },
      });
    } catch (err) {
      return next(err);
    }
  });

  // Patient Payments (Read + Pay)
  router.get("/payments", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      const payments = await Payment.find({ patient: patient._id })
        .populate("appointment", "appointmentCode appointmentDate appointmentTime status")
        .populate({
          path: "doctor",
          populate: [
            { path: "user", select: "fullName" },
            { path: "department", select: "name" },
          ],
        })
        .sort({ createdAt: -1 })
        .lean();

      return res.json({
        success: true,
        data: { payments },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/payments/:id/pay", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Payment record not found." });
      }
      const payment = await Payment.findById(req.params.id);
      if (!payment) {
        return res
          .status(404)
          .json({ success: false, message: "Payment record not found." });
      }
      if (String(payment.patient) !== String(patient._id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to modify this payment.",
        });
      }
      if (payment.status === "Paid") {
        return res.status(400).json({
          success: false,
          message: "This consultation fee has already been paid.",
        });
      }

      const method = String(req.body.paymentMethod || payment.paymentMethod);
      if (!Payment.PAYMENT_METHODS.includes(method)) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment method.",
        });
      }

      payment.paymentMethod = method;
      payment.status = "Paid";
      payment.paidAt = new Date();
      payment.transactionRef =
        String(req.body.transactionRef || "").trim() ||
        generatePrefixedCode("TXN");
      await payment.save();

      return res.json({
        success: true,
        message: `Payment ${payment.paymentCode} completed successfully.`,
        data: { payment },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/profile", (req, res) => {
    return res.json({
      success: true,
      data: {
        user: req.user,
        patient: req.patientProfile,
      },
    });
  });

  router.put("/profile", async (req, res, next) => {
    try {
      const patient = req.patientProfile;
      const fullName = String(req.body.fullName || "").trim();
      const phone = String(req.body.phone || "").trim();
      const dobStr = String(req.body.dateOfBirth || "").trim();
      const gender = String(req.body.gender || "").trim();
      const address = String(req.body.address || "").trim();
      const bloodGroup = String(req.body.bloodGroup || "").trim() || null;
      const emergencyContact =
        String(req.body.emergencyContact || "").trim() || null;

      const currentPassword = String(req.body.currentPassword || "");
      const newPassword = String(req.body.newPassword || "");
      const confirmPassword = String(req.body.confirmPassword || "");

      const errors = [];
      if (fullName.length < 2) {
        errors.push("Full name must be at least 2 characters.");
      }
      if (!isValidPhone(phone)) {
        errors.push("Please enter a valid phone number.");
      }
      if (!["Male", "Female", "Other"].includes(gender)) {
        errors.push("Please select a valid gender.");
      }
      if (address.length < 5) {
        errors.push("Please enter a valid residential address.");
      }
      if (emergencyContact && !isValidPhone(emergencyContact)) {
        errors.push("Emergency contact number format is invalid.");
      }

      let dob = patient.dateOfBirth;
      if (dobStr) {
        const parsedDob = parseDateOnly(dobStr);
        if (!parsedDob) {
          errors.push("Invalid date of birth format.");
        } else if (parsedDob.iso >= toLocalIsoDate()) {
          errors.push("Date of birth must be in the past.");
        } else {
          dob = parsedDob.iso;
        }
      }

      const userWithPw = await User.findById(req.user._id).select(
        "+passwordHash"
      );
      if (newPassword || currentPassword) {
        if (!(await userWithPw.comparePassword(currentPassword))) {
          errors.push("Current password is incorrect.");
        }
        const pwCheck = validatePasswordStrength(newPassword);
        if (!pwCheck.valid) {
          errors.push(pwCheck.message);
        }
        if (newPassword !== confirmPassword) {
          errors.push("New password and confirmation do not match.");
        }
      }

      if (errors.length > 0) {
        return res
          .status(400)
          .json({ success: false, message: errors[0], errors });
      }

      userWithPw.fullName = fullName;
      userWithPw.phone = phone;
      if (newPassword) {
        await userWithPw.setPassword(newPassword);
      }
      await userWithPw.save();

      patient.dateOfBirth = dob;
      patient.gender = gender;
      patient.address = address;
      patient.bloodGroup = bloodGroup;
      patient.emergencyContact = emergencyContact;
      await patient.save();

      return res.json({
        success: true,
        message: "Your profile has been updated.",
        data: {
          user: {
            _id: userWithPw._id,
            fullName: userWithPw.fullName,
            email: userWithPw.email,
            phone: userWithPw.phone,
            role: userWithPw.role,
          },
          patient,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createPatientRouter,
};
