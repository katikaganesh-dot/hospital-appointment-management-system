const express = require("express");
const mongoose = require("mongoose");
const {
  User,
  Department,
  Patient,
  Doctor,
  DoctorAvailability,
  Appointment,
} = require("../models");
const { escapeRegex } = require("../utils/validators");
const {
  generateTimeSlotsForDate,
  parseDateOnly,
  toLocalIsoDate,
} = require("../utils/slots");

const DAY_NAMES_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function withSpecializationAlias(doc) {
  if (!doc) return doc;
  return {
    ...doc,
    specialization: doc.department || doc.specialization || null,
  };
}

function createPublicRouter(config) {
  const router = express.Router();

  router.get("/health", (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    return res.status(connected ? 200 : 503).json({
      status: connected ? "ok" : "error",
      database: connected ? "connected" : "unavailable",
      driver: "mongoose-mongodb-atlas",
    });
  });

  router.get("/public/home", async (_req, res, next) => {
    try {
      const departments = await Department.find({ isActive: true })
        .sort({ name: 1 })
        .lean();

      const activeUsers = await User.find({ role: "doctor", isActive: true })
        .select("_id")
        .lean();
      const activeUserIds = activeUsers.map((u) => u._id);

      const doctorsRaw = await Doctor.find({
        isAvailable: true,
        user: { $in: activeUserIds },
      })
        .populate("user", "fullName email phone isActive")
        .populate("department", "name code iconClass")
        .sort({ experienceYears: -1 })
        .limit(6)
        .lean();

      const doctors = doctorsRaw.map(withSpecializationAlias);

      const [doctorsCount, patientsCount, completedAppointments] =
        await Promise.all([
          Doctor.countDocuments({ user: { $in: activeUserIds } }),
          Patient.countDocuments(),
          Appointment.countDocuments({ status: Appointment.STATUS_COMPLETED }),
        ]);

      return res.json({
        success: true,
        data: {
          hospital: {
            name: config.hospitalName,
            email: config.hospitalEmail,
            phone: config.hospitalPhone,
            address: config.hospitalAddress,
          },
          departments,
          specializations: departments,
          doctors,
          stats: {
            doctorsCount,
            specializationsCount: departments.length,
            departmentsCount: departments.length,
            patientsCount,
            completedAppointments,
          },
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/doctors", async (req, res, next) => {
    try {
      const q = String(req.query.q || "").trim();
      const departmentId = String(
        req.query.departmentId || req.query.specializationId || ""
      ).trim();
      const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
      const limit = Math.max(
        1,
        Math.min(
          50,
          parseInt(req.query.limit || String(config.itemsPerPage), 10) ||
            config.itemsPerPage
        )
      );

      const allActiveDocUsers = await User.find({
        role: "doctor",
        isActive: true,
      })
        .select("_id fullName")
        .lean();

      const filter = {
        user: { $in: allActiveDocUsers.map((u) => u._id) },
      };

      if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
        filter.department = departmentId;
      }

      if (q) {
        const regex = new RegExp(escapeRegex(q), "i");
        const matchedUserIds = allActiveDocUsers
          .filter((u) => regex.test(u.fullName))
          .map((u) => u._id);
        const matchedDepts = await Department.find({ name: regex })
          .select("_id")
          .lean();
        const matchedDeptIds = matchedDepts.map((d) => d._id);

        filter.$or = [
          { qualification: regex },
          { user: { $in: matchedUserIds } },
          { department: { $in: matchedDeptIds } },
        ];
      }

      const [total, doctorsRaw, departments] = await Promise.all([
        Doctor.countDocuments(filter),
        Doctor.find(filter)
          .populate("user", "fullName email phone isActive")
          .populate("department", "name code iconClass")
          .sort({ isAvailable: -1, createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Department.find({ isActive: true }).sort({ name: 1 }).lean(),
      ]);

      return res.json({
        success: true,
        data: {
          doctors: doctorsRaw.map(withSpecializationAlias),
          departments,
          specializations: departments,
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

  router.get("/doctors/:id", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }

      const doctorRaw = await Doctor.findById(req.params.id)
        .populate("user", "fullName email phone isActive")
        .populate("department", "name code description iconClass")
        .lean();

      if (!doctorRaw || !doctorRaw.user || !doctorRaw.user.isActive) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }

      const availabilities = await DoctorAvailability.find({
        doctor: doctorRaw._id,
        isActive: true,
      })
        .sort({ dayOfWeek: 1 })
        .lean({ virtuals: true });

      const enrichedAvailabilities = availabilities.map((a) => ({
        ...a,
        dayName: DoctorAvailability.DAY_NAMES[a.dayOfWeek] || "",
      }));

      return res.json({
        success: true,
        data: {
          doctor: withSpecializationAlias(doctorRaw),
          availabilities: enrichedAvailabilities,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/doctors/:id/slots", async (req, res, next) => {
    try {
      const dateStr = String(req.query.date || "").trim();
      if (!dateStr) {
        return res.status(400).json({
          success: false,
          message: "Date parameter (YYYY-MM-DD) is required.",
          slots: [],
        });
      }

      const parsedDate = parseDateOnly(dateStr);
      if (!parsedDate) {
        return res.status(400).json({
          success: false,
          message: "Invalid date format. Use YYYY-MM-DD.",
          slots: [],
        });
      }

      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(404).json({
          success: false,
          message: "Doctor not found.",
          slots: [],
        });
      }

      const doctor = await Doctor.findById(req.params.id)
        .populate("user", "fullName isActive")
        .lean();

      if (!doctor || !doctor.user || !doctor.user.isActive) {
        return res.status(404).json({
          success: false,
          message: "Doctor not found.",
          slots: [],
        });
      }

      if (!doctor.isAvailable) {
        return res.json({
          success: true,
          doctorId: doctor._id,
          date: dateStr,
          isDoctorAvailable: false,
          message: "This doctor is currently not accepting new appointments.",
          slots: [],
        });
      }

      if (parsedDate.iso < toLocalIsoDate()) {
        return res.json({
          success: true,
          doctorId: doctor._id,
          date: dateStr,
          isDoctorAvailable: true,
          message: "Cannot view or book slots in the past.",
          slots: [],
        });
      }

      const slots = await generateTimeSlotsForDate(doctor._id, parsedDate.iso);
      const dayName = DAY_NAMES_FULL[parsedDate.dateObj.getDay()];
      const message =
        slots.length > 0
          ? ""
          : `Dr. ${doctor.user.fullName} has no consultation hours on ${dayName}.`;

      return res.json({
        success: true,
        doctorId: doctor._id,
        date: dateStr,
        dayName,
        isDoctorAvailable: true,
        message,
        slots,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createPublicRouter,
};
