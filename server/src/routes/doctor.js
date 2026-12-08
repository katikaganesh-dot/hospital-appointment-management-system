const express = require("express");
const mongoose = require("mongoose");
const {
  User,
  Patient,
  Doctor,
  DoctorAvailability,
  Appointment,
  Prescription,
  MedicalRecord,
  Payment,
} = require("../models");
const { createAuthMiddleware } = require("../middleware/auth");
const { createUploadMiddleware } = require("../middleware/upload");
const {
  uploadDoctorImage,
  deleteCloudinaryImage,
} = require("../config/cloudinary");
const {
  generatePrefixedCode,
  parseDateOnly,
  parseTimeStr,
  toLocalIsoDate,
} = require("../utils/slots");
const {
  escapeRegex,
  isValidPhone,
  validatePasswordStrength,
} = require("../utils/validators");
const { sendAppointmentNotification } = require("../utils/mailer");

function createDoctorRouter(config) {
  const router = express.Router();
  const { authenticate, roleRequired } = createAuthMiddleware(config);
  const uploadPhoto = createUploadMiddleware(config);

  router.use(authenticate, roleRequired("doctor"));

  router.get("/dashboard", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      if (!doctor) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor profile not found." });
      }

      const today = toLocalIsoDate();
      const allAppts = await Appointment.find({ doctor: doctor._id })
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email phone" },
        })
        .sort({ appointmentDate: 1, appointmentTime: 1 })
        .lean({ virtuals: true });

      const todaysAppointments = allAppts.filter(
        (a) => a.appointmentDate === today
      );
      const pendingRequests = allAppts.filter(
        (a) => a.status === Appointment.STATUS_PENDING
      );
      const confirmedUpcoming = allAppts.filter(
        (a) =>
          a.status === Appointment.STATUS_CONFIRMED &&
          a.appointmentDate >= today
      );
      const completedCount = allAppts.filter(
        (a) => a.status === Appointment.STATUS_COMPLETED
      ).length;

      const stats = {
        todayCount: todaysAppointments.length,
        pendingCount: pendingRequests.length,
        confirmedCount: confirmedUpcoming.length,
        completedCount,
        totalCount: allAppts.length,
      };

      const chartCounts = {
        Pending: pendingRequests.length,
        Confirmed: allAppts.filter(
          (a) => a.status === Appointment.STATUS_CONFIRMED
        ).length,
        Completed: completedCount,
        Cancelled: allAppts.filter(
          (a) => a.status === Appointment.STATUS_CANCELLED
        ).length,
        Rejected: allAppts.filter(
          (a) => a.status === Appointment.STATUS_REJECTED
        ).length,
      };

      const availabilities = await DoctorAvailability.find({
        doctor: doctor._id,
        isActive: true,
      })
        .sort({ dayOfWeek: 1 })
        .lean({ virtuals: true });

      const doctorJson = doctor.toObject ? doctor.toObject() : { ...doctor };
      doctorJson.specialization = doctorJson.department;

      return res.json({
        success: true,
        data: {
          doctor: doctorJson,
          stats,
          chartCounts,
          todaysAppointments,
          pendingRequests: pendingRequests.slice(0, 8),
          confirmedUpcoming: confirmedUpcoming.slice(0, 8),
          availabilities: availabilities.map((a) => ({
            ...a,
            dayName: DoctorAvailability.DAY_NAMES[a.dayOfWeek] || "",
          })),
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/appointments", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      const statusFilter = String(req.query.status || "all").trim();
      const dateFilter = String(req.query.dateFilter || "all").trim();
      const q = String(req.query.q || "").trim();
      const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
      const limit = Math.max(
        1,
        Math.min(
          50,
          parseInt(req.query.limit || String(config.itemsPerPage), 10) ||
            config.itemsPerPage
        )
      );

      const filter = { doctor: doctor._id };
      if (Appointment.ALL_STATUSES.includes(statusFilter)) {
        filter.status = statusFilter;
      }

      const today = toLocalIsoDate();
      if (dateFilter === "today") {
        filter.appointmentDate = today;
      } else if (dateFilter === "upcoming") {
        filter.appointmentDate = { $gte: today };
      } else if (dateFilter === "past") {
        filter.appointmentDate = { $lt: today };
      }

      if (q) {
        const regex = new RegExp(escapeRegex(q), "i");
        const matchedUsers = await User.find({
          role: "patient",
          fullName: regex,
        })
          .select("_id")
          .lean();
        const matchedPatients = await Patient.find({
          user: { $in: matchedUsers.map((u) => u._id) },
        })
          .select("_id")
          .lean();

        filter.$or = [
          { appointmentCode: regex },
          { reason: regex },
          { patient: { $in: matchedPatients.map((p) => p._id) } },
        ];
      }

      const [total, appointments] = await Promise.all([
        Appointment.countDocuments(filter),
        Appointment.find(filter)
          .populate({
            path: "patient",
            populate: { path: "user", select: "fullName email phone" },
          })
          .sort({ appointmentDate: -1, appointmentTime: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean({ virtuals: true }),
      ]);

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

  router.get("/appointments/:id", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }

      const appt = await Appointment.findById(req.params.id).populate({
        path: "patient",
        populate: { path: "user", select: "fullName email phone" },
      });

      if (!appt) {
        return res
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }
      if (String(appt.doctor) !== String(doctor._id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to view this appointment.",
        });
      }

      const [prescription, medicalRecords, payment] = await Promise.all([
        Prescription.findOne({ appointment: appt._id }).lean(),
        MedicalRecord.find({ appointment: appt._id })
          .sort({ recordedAt: -1 })
          .lean(),
        Payment.findOne({ appointment: appt._id }).lean(),
      ]);

      return res.json({
        success: true,
        data: {
          appointment: appt,
          prescription,
          medicalRecords,
          payment,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/appointments/:id/status", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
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

      if (String(appt.doctor._id) !== String(doctor._id)) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to manage this appointment.",
        });
      }

      const action = String(req.body.action || "").trim().toLowerCase();
      const doctorNotes = String(req.body.doctorNotes || "").trim();

      let eventType = "";
      let message = "";

      if (action === "confirm") {
        if (appt.status !== Appointment.STATUS_PENDING) {
          return res.status(400).json({
            success: false,
            message: "Only pending appointments can be confirmed.",
          });
        }
        appt.status = Appointment.STATUS_CONFIRMED;
        eventType = "confirmed";
        message = `Appointment ${appt.appointmentCode} confirmed.`;
      } else if (action === "reject") {
        if (appt.status !== Appointment.STATUS_PENDING) {
          return res.status(400).json({
            success: false,
            message: "Only pending appointments can be rejected.",
          });
        }
        appt.status = Appointment.STATUS_REJECTED;
        eventType = "rejected";
        message = `Appointment ${appt.appointmentCode} rejected.`;
      } else if (action === "complete") {
        if (appt.status !== Appointment.STATUS_CONFIRMED) {
          return res.status(400).json({
            success: false,
            message: "Only confirmed appointments can be marked as completed.",
          });
        }
        appt.status = Appointment.STATUS_COMPLETED;
        eventType = "completed";
        message = `Appointment ${appt.appointmentCode} marked as completed.`;
      } else {
        return res
          .status(400)
          .json({ success: false, message: "Invalid appointment action." });
      }

      if (doctorNotes) {
        appt.doctorNotes = doctorNotes;
      }

      await appt.save();
      await sendAppointmentNotification(config, appt, eventType);

      return res.json({
        success: true,
        message,
        data: { appointment: appt },
      });
    } catch (err) {
      return next(err);
    }
  });

  // Doctor Prescriptions CRUD
  router.get("/prescriptions", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      const prescriptions = await Prescription.find({ doctor: doctor._id })
        .populate("appointment", "appointmentCode appointmentDate appointmentTime")
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email phone" },
        })
        .sort({ issuedAt: -1 })
        .lean();
      return res.json({ success: true, data: { prescriptions } });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/prescriptions", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      const appointmentId = String(req.body.appointmentId || "").trim();
      const diagnosis = String(req.body.diagnosis || "").trim();
      const medications = Array.isArray(req.body.medications)
        ? req.body.medications
        : [];
      const advice = String(req.body.advice || "").trim();
      const followUpRaw = String(req.body.followUpDate || "").trim();
      const followUpDate = followUpRaw
        ? parseDateOnly(followUpRaw)?.iso || null
        : null;

      if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
        return res
          .status(400)
          .json({ success: false, message: "Valid appointmentId is required." });
      }
      const appt = await Appointment.findById(appointmentId);
      if (!appt || String(appt.doctor) !== String(doctor._id)) {
        return res.status(404).json({
          success: false,
          message: "Appointment not found for this doctor.",
        });
      }

      const prescription = await Prescription.create({
        prescriptionCode: generatePrefixedCode("RX"),
        appointment: appt._id,
        patient: appt.patient,
        doctor: doctor._id,
        diagnosis,
        medications,
        advice,
        followUpDate,
      });

      return res.status(201).json({
        success: true,
        message: `Prescription ${prescription.prescriptionCode} created.`,
        data: { prescription },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.put("/prescriptions/:id", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Prescription not found." });
      }
      const prescription = await Prescription.findById(req.params.id);
      if (!prescription || String(prescription.doctor) !== String(doctor._id)) {
        return res
          .status(404)
          .json({ success: false, message: "Prescription not found." });
      }

      if (req.body.diagnosis !== undefined) {
        prescription.diagnosis = String(req.body.diagnosis).trim();
      }
      if (Array.isArray(req.body.medications)) {
        prescription.medications = req.body.medications;
      }
      if (req.body.advice !== undefined) {
        prescription.advice = String(req.body.advice).trim();
      }
      if (req.body.followUpDate !== undefined) {
        const raw = String(req.body.followUpDate || "").trim();
        prescription.followUpDate = raw ? parseDateOnly(raw)?.iso || null : null;
      }

      await prescription.save();
      return res.json({
        success: true,
        message: "Prescription updated.",
        data: { prescription },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.delete("/prescriptions/:id", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Prescription not found." });
      }
      const prescription = await Prescription.findById(req.params.id);
      if (!prescription || String(prescription.doctor) !== String(doctor._id)) {
        return res
          .status(404)
          .json({ success: false, message: "Prescription not found." });
      }
      await Prescription.findByIdAndDelete(prescription._id);
      return res.json({ success: true, message: "Prescription deleted." });
    } catch (err) {
      return next(err);
    }
  });

  // Doctor Medical Records CRUD
  router.get("/medical-records", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      const records = await MedicalRecord.find({ doctor: doctor._id })
        .populate("appointment", "appointmentCode appointmentDate")
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email" },
        })
        .sort({ recordedAt: -1 })
        .lean();
      return res.json({ success: true, data: { records } });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/medical-records", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      const patientId = String(req.body.patientId || "").trim();
      const appointmentId = String(req.body.appointmentId || "").trim();
      let resolvedPatientId = patientId;
      let resolvedApptId = null;

      if (appointmentId && mongoose.Types.ObjectId.isValid(appointmentId)) {
        const appt = await Appointment.findById(appointmentId);
        if (!appt || String(appt.doctor) !== String(doctor._id)) {
          return res.status(404).json({
            success: false,
            message: "Appointment not found for this doctor.",
          });
        }
        resolvedApptId = appt._id;
        resolvedPatientId = String(appt.patient);
      }

      if (!mongoose.Types.ObjectId.isValid(resolvedPatientId)) {
        return res
          .status(400)
          .json({ success: false, message: "Valid patientId is required." });
      }

      const record = await MedicalRecord.create({
        recordCode: generatePrefixedCode("MR"),
        patient: resolvedPatientId,
        doctor: doctor._id,
        appointment: resolvedApptId,
        recordType: req.body.recordType || "Consultation Note",
        title: String(req.body.title || "").trim(),
        summary: String(req.body.summary || "").trim(),
        vitals: req.body.vitals || {},
      });

      return res.status(201).json({
        success: true,
        message: `Medical record ${record.recordCode} saved.`,
        data: { record },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.put("/medical-records/:id", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Medical record not found." });
      }
      const record = await MedicalRecord.findById(req.params.id);
      if (!record || String(record.doctor) !== String(doctor._id)) {
        return res
          .status(404)
          .json({ success: false, message: "Medical record not found." });
      }

      if (req.body.recordType !== undefined) {
        record.recordType = req.body.recordType;
      }
      if (req.body.title !== undefined) {
        record.title = String(req.body.title).trim();
      }
      if (req.body.summary !== undefined) {
        record.summary = String(req.body.summary).trim();
      }
      if (req.body.vitals !== undefined) {
        record.vitals = { ...record.vitals, ...req.body.vitals };
      }

      await record.save();
      return res.json({
        success: true,
        message: "Medical record updated.",
        data: { record },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.delete("/medical-records/:id", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Medical record not found." });
      }
      const record = await MedicalRecord.findById(req.params.id);
      if (!record || String(record.doctor) !== String(doctor._id)) {
        return res
          .status(404)
          .json({ success: false, message: "Medical record not found." });
      }
      await MedicalRecord.findByIdAndDelete(record._id);
      return res.json({ success: true, message: "Medical record deleted." });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/availability", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      const records = await DoctorAvailability.find({ doctor: doctor._id })
        .sort({ dayOfWeek: 1 })
        .lean();

      const byDay = new Map(records.map((r) => [r.dayOfWeek, r]));
      const schedule = DoctorAvailability.DAY_NAMES.map((dayName, dayOfWeek) => {
        const rec = byDay.get(dayOfWeek);
        return {
          dayOfWeek,
          dayName,
          isActive: rec ? rec.isActive : false,
          startTime: rec ? rec.startTime : "09:00",
          endTime: rec ? rec.endTime : "17:00",
          slotDurationMinutes: rec ? rec.slotDurationMinutes : 30,
        };
      });

      return res.json({
        success: true,
        data: {
          isAvailable: doctor.isAvailable,
          schedule,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.put("/availability", async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      const isAvailable = Boolean(req.body.isAvailable);
      const scheduleInput = Array.isArray(req.body.schedule)
        ? req.body.schedule
        : [];

      if (scheduleInput.length !== 7) {
        return res.status(400).json({
          success: false,
          message: "Schedule must include all 7 days (0=Monday .. 6=Sunday).",
        });
      }

      const errors = [];
      const validated = [];

      for (let idx = 0; idx < 7; idx += 1) {
        const item = scheduleInput[idx] || {};
        const dayOfWeek = Number.isInteger(item.dayOfWeek)
          ? item.dayOfWeek
          : idx;
        const dayName =
          DoctorAvailability.DAY_NAMES[dayOfWeek] || `Day ${dayOfWeek}`;
        const isActive = Boolean(item.isActive);
        const startT = parseTimeStr(String(item.startTime || "09:00"));
        const endT = parseTimeStr(String(item.endTime || "17:00"));
        const duration = Number(item.slotDurationMinutes || 30);

        if (!startT || !endT) {
          errors.push(`Invalid time format for ${dayName}.`);
          continue;
        }
        if (isActive && endT.totalMinutes <= startT.totalMinutes) {
          errors.push(`${dayName}: End time must be after start time.`);
          continue;
        }
        if (![15, 20, 30, 45, 60].includes(duration)) {
          errors.push(
            `${dayName}: Slot duration must be 15, 20, 30, 45, or 60 minutes.`
          );
          continue;
        }
        validated.push({
          dayOfWeek,
          isActive,
          startTime: startT.hhmm,
          endTime: endT.hhmm,
          slotDurationMinutes: duration,
        });
      }

      if (errors.length > 0) {
        return res
          .status(400)
          .json({ success: false, message: errors[0], errors });
      }

      doctor.isAvailable = isAvailable;
      await doctor.save();

      for (const item of validated) {
        await DoctorAvailability.findOneAndUpdate(
          { doctor: doctor._id, dayOfWeek: item.dayOfWeek },
          {
            $set: {
              isActive: item.isActive,
              startTime: item.startTime,
              endTime: item.endTime,
              slotDurationMinutes: item.slotDurationMinutes,
            },
          },
          { upsert: true, new: true }
        );
      }

      return res.json({
        success: true,
        message: "Your consultation schedule and availability have been saved.",
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/profile", (req, res) => {
    const doctorObj = req.doctorProfile?.toObject
      ? req.doctorProfile.toObject()
      : { ...req.doctorProfile };
    doctorObj.specialization = doctorObj.department;
    return res.json({
      success: true,
      data: {
        user: req.user,
        doctor: doctorObj,
      },
    });
  });

  router.put("/profile", uploadPhoto, async (req, res, next) => {
    try {
      const doctor = req.doctorProfile;
      const fullName = String(req.body.fullName || "").trim();
      const phone = String(req.body.phone || "").trim();
      const qualification = String(req.body.qualification || "").trim();
      const experienceYears = Number(req.body.experienceYears);
      const consultationFee = Number(req.body.consultationFee);
      const bio = String(req.body.bio || "").trim();
      const isAvailable =
        req.body.isAvailable === true ||
        req.body.isAvailable === "true" ||
        req.body.isAvailable === "on";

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
      if (qualification.length < 2) {
        errors.push("Qualification is required.");
      }
      if (!Number.isFinite(experienceYears) || experienceYears < 0) {
        errors.push("Experience years must be 0 or greater.");
      }
      if (!Number.isFinite(consultationFee) || consultationFee < 0) {
        errors.push("Consultation fee must be 0 or greater.");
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

      if (req.file) {
        const uploaded = await uploadDoctorImage(req.file, config);
        if (uploaded) {
          if (doctor.profilePhotoPublicId) {
            await deleteCloudinaryImage(doctor.profilePhotoPublicId, config);
          }
          doctor.profilePhoto = uploaded.url;
          doctor.profilePhotoPublicId = uploaded.publicId;
        }
      }

      userWithPw.fullName = fullName;
      userWithPw.phone = phone;
      if (newPassword) {
        await userWithPw.setPassword(newPassword);
      }
      await userWithPw.save();

      doctor.qualification = qualification;
      doctor.experienceYears = Math.floor(experienceYears);
      doctor.consultationFee = consultationFee;
      doctor.bio = bio;
      doctor.isAvailable = isAvailable;
      await doctor.save();

      const doctorObj = doctor.toObject();
      doctorObj.specialization = doctorObj.department;

      return res.json({
        success: true,
        message: "Doctor profile updated successfully.",
        data: {
          user: {
            _id: userWithPw._id,
            fullName: userWithPw.fullName,
            email: userWithPw.email,
            phone: userWithPw.phone,
            role: userWithPw.role,
          },
          doctor: doctorObj,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createDoctorRouter,
};
