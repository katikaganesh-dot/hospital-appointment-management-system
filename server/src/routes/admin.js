const express = require("express");
const mongoose = require("mongoose");
const {
  User,
  Department,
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
  escapeRegex,
  isValidEmail,
  isValidPhone,
  validatePasswordStrength,
} = require("../utils/validators");
const { parseDateOnly, parseTimeStr, toLocalIsoDate } = require("../utils/slots");
const { sendAppointmentNotification } = require("../utils/mailer");

function escapeCsvCell(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function mapDoctorAlias(doc) {
  if (!doc) return doc;
  if (doc.doctor && doc.doctor.department) {
    doc.doctor.specialization = doc.doctor.department;
  } else if (doc.department) {
    doc.specialization = doc.department;
  }
  return doc;
}

function sanitizePayment(pay) {
  if (!pay) return pay;
  // Never expose sensitive raw credentials; keep only non-sensitive internal code & masked ref
  const ref = pay.transactionRef ? String(pay.transactionRef) : "";
  const maskedRef =
    ref.length > 6 ? `${ref.slice(0, 4)}****${ref.slice(-2)}` : ref;
  return {
    ...pay,
    transactionRef: maskedRef,
  };
}

function createAdminRouter(config) {
  const router = express.Router();
  const { authenticate, roleRequired } = createAuthMiddleware(config);
  const uploadPhoto = createUploadMiddleware(config);

  router.use(authenticate, roleRequired("admin"));

  // 1. Dashboard Overview (Real MongoDB Aggregations)
  router.get("/dashboard", async (_req, res, next) => {
    try {
      const activeDocUsers = await User.find({ role: "doctor", isActive: true })
        .select("_id")
        .lean();

      const [
        totalPatients,
        totalDoctors,
        activeDoctors,
        totalAppointments,
        pendingAppointments,
        confirmedAppointments,
        completedAppointments,
        cancelledAppointments,
        rejectedAppointments,
        departmentsCount,
        allDepts,
        allDoctors,
        apptByDocAgg,
        paidPaymentsAgg,
        recentAppointmentsRaw,
        apptTrendsAgg,
        revenueByDateAgg,
        patientGenderAgg,
      ] = await Promise.all([
        Patient.countDocuments(),
        Doctor.countDocuments(),
        Doctor.countDocuments({
          user: { $in: activeDocUsers.map((u) => u._id) },
        }),
        Appointment.countDocuments(),
        Appointment.countDocuments({ status: Appointment.STATUS_PENDING }),
        Appointment.countDocuments({ status: Appointment.STATUS_CONFIRMED }),
        Appointment.countDocuments({ status: Appointment.STATUS_COMPLETED }),
        Appointment.countDocuments({ status: Appointment.STATUS_CANCELLED }),
        Appointment.countDocuments({ status: Appointment.STATUS_REJECTED }),
        Department.countDocuments({ isActive: true }),
        Department.find().sort({ name: 1 }).lean(),
        Doctor.find()
          .populate("user", "fullName")
          .populate("department", "name")
          .lean(),
        Appointment.aggregate([
          {
            $group: {
              _id: "$doctor",
              total: { $sum: 1 },
              completed: {
                $sum: {
                  $cond: [{ $eq: ["$status", "Completed"] }, 1, 0],
                },
              },
            },
          },
        ]),
        Payment.aggregate([
          { $match: { status: "Paid" } },
          {
            $group: {
              _id: "$doctor",
              totalRevenue: { $sum: "$amount" },
              paidCount: { $sum: 1 },
            },
          },
        ]),
        Appointment.find()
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
          .sort({ bookingDate: -1 })
          .limit(8)
          .lean(),
        Appointment.aggregate([
          {
            $group: {
              _id: "$appointmentDate",
              total: { $sum: 1 },
              completed: {
                $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
              },
              pending: {
                $sum: { $cond: [{ $eq: ["$status", "Pending"] }, 1, 0] },
              },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 14 },
        ]),
        Payment.aggregate([
          { $match: { status: "Paid" } },
          {
            $group: {
              _id: {
                $dateToString: {
                  format: "%Y-%m-%d",
                  date: { $ifNull: ["$paidAt", "$createdAt"] },
                },
              },
              revenue: { $sum: "$amount" },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 14 },
        ]),
        Patient.aggregate([
          { $group: { _id: "$gender", count: { $sum: 1 } } },
        ]),
      ]);

      const docApptMap = new Map(
        apptByDocAgg.map((row) => [String(row._id), row])
      );
      const docRevMap = new Map(
        paidPaymentsAgg.map((row) => [String(row._id), row])
      );

      const deptCountMap = new Map();
      const doctorPerformance = [];
      let totalPaidRevenue = 0;

      for (const row of paidPaymentsAgg) {
        totalPaidRevenue += Number(row.totalRevenue || 0);
      }

      for (const doc of allDoctors) {
        const deptKey = String(doc.department?._id || doc.department);
        const apptRow = docApptMap.get(String(doc._id)) || {
          total: 0,
          completed: 0,
        };
        const revRow = docRevMap.get(String(doc._id)) || {
          totalRevenue: 0,
          paidCount: 0,
        };
        deptCountMap.set(
          deptKey,
          (deptCountMap.get(deptKey) || 0) + apptRow.total
        );
        doctorPerformance.push({
          doctorId: doc._id,
          name: doc.user?.fullName || "Unknown",
          department: doc.department?.name || "General",
          totalAppointments: apptRow.total,
          completedAppointments: apptRow.completed,
          revenue: Number(revRow.totalRevenue || 0),
        });
      }

      doctorPerformance.sort(
        (a, b) => b.totalAppointments - a.totalAppointments
      );

      const specLabels = allDepts.map((d) => d.name);
      const specCounts = allDepts.map(
        (d) => deptCountMap.get(String(d._id)) || 0
      );

      return res.json({
        success: true,
        data: {
          stats: {
            totalPatients,
            totalDoctors,
            activeDoctors,
            totalAppointments,
            pendingAppointments,
            confirmedAppointments,
            completedAppointments,
            cancelledAppointments,
            rejectedAppointments,
            specializationsCount: departmentsCount,
            departmentsCount,
            totalPaidRevenue,
          },
          statusChart: {
            Pending: pendingAppointments,
            Confirmed: confirmedAppointments,
            Completed: completedAppointments,
            Cancelled: cancelledAppointments,
            Rejected: rejectedAppointments,
          },
          specLabels,
          specCounts,
          departmentChart: allDepts.map((d) => ({
            name: d.name,
            appointments: deptCountMap.get(String(d._id)) || 0,
          })),
          appointmentTrends: apptTrendsAgg.map((r) => ({
            date: r._id,
            total: r.total,
            completed: r.completed,
            pending: r.pending,
          })),
          revenueTrends: revenueByDateAgg.map((r) => ({
            date: r._id,
            revenue: Number(r.revenue || 0),
            payments: r.count,
          })),
          patientGender: patientGenderAgg.map((r) => ({
            gender: r._id,
            count: r.count,
          })),
          doctorPerformance: doctorPerformance.slice(0, 6),
          recentAppointments: recentAppointmentsRaw.map(mapDoctorAlias),
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  // 2. Doctors CRUD + Profile + Availability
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

      const filter = {};
      if (departmentId && mongoose.Types.ObjectId.isValid(departmentId)) {
        filter.department = departmentId;
      }

      if (q) {
        const regex = new RegExp(escapeRegex(q), "i");
        const matchedUsers = await User.find({
          role: "doctor",
          $or: [{ fullName: regex }, { email: regex }],
        })
          .select("_id")
          .lean();
        const matchedDepts = await Department.find({ name: regex })
          .select("_id")
          .lean();

        filter.$or = [
          { qualification: regex },
          { user: { $in: matchedUsers.map((u) => u._id) } },
          { department: { $in: matchedDepts.map((d) => d._id) } },
        ];
      }

      const [total, doctorsRaw, departments] = await Promise.all([
        Doctor.countDocuments(filter),
        Doctor.find(filter)
          .populate("user", "fullName email phone isActive createdAt")
          .populate("department", "name code iconClass")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Department.find().sort({ name: 1 }).lean(),
      ]);

      return res.json({
        success: true,
        data: {
          doctors: doctorsRaw.map(mapDoctorAlias),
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
        .populate("user", "fullName email phone isActive createdAt")
        .populate("department", "name code description")
        .lean();
      if (!doctorRaw) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }

      const [departments, availabilities, recentAppointments, totalAppts, completedAppts, pendingAppts] =
        await Promise.all([
          Department.find().sort({ name: 1 }).lean(),
          DoctorAvailability.find({ doctor: doctorRaw._id })
            .sort({ dayOfWeek: 1 })
            .lean(),
          Appointment.find({ doctor: doctorRaw._id })
            .populate({
              path: "patient",
              populate: { path: "user", select: "fullName email phone" },
            })
            .sort({ appointmentDate: -1, appointmentTime: -1 })
            .limit(10)
            .lean(),
          Appointment.countDocuments({ doctor: doctorRaw._id }),
          Appointment.countDocuments({
            doctor: doctorRaw._id,
            status: Appointment.STATUS_COMPLETED,
          }),
          Appointment.countDocuments({
            doctor: doctorRaw._id,
            status: { $in: [Appointment.STATUS_PENDING, Appointment.STATUS_CONFIRMED] },
          }),
        ]);

      return res.json({
        success: true,
        data: {
          doctor: mapDoctorAlias(doctorRaw),
          departments,
          specializations: departments,
          availabilities: availabilities.map((a) => ({
            ...a,
            dayName: DoctorAvailability.DAY_NAMES[a.dayOfWeek] || "",
          })),
          recentAppointments,
          stats: {
            totalAppointments: totalAppts,
            completedAppointments: completedAppts,
            activeAppointments: pendingAppts,
          },
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/doctors/:id/availability", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }
      const doctor = await Doctor.findById(req.params.id)
        .populate("user", "fullName")
        .lean();
      if (!doctor) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }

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
          doctorName: doctor.user?.fullName || "",
          isAvailable: doctor.isAvailable,
          schedule,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.put("/doctors/:id/availability", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }
      const doctor = await Doctor.findById(req.params.id);
      if (!doctor) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }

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
        message: "Doctor availability schedule updated.",
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post("/doctors", uploadPhoto, async (req, res, next) => {
    try {
      const fullName = String(req.body.fullName || "").trim();
      const email = String(req.body.email || "").trim().toLowerCase();
      const phone = String(req.body.phone || "").trim();
      const password = String(req.body.password || "");
      const departmentId = String(
        req.body.departmentId || req.body.specializationId || ""
      ).trim();
      const qualification = String(req.body.qualification || "").trim();
      const experienceYears = Number(req.body.experienceYears);
      const consultationFee = Number(req.body.consultationFee);
      const bio = String(req.body.bio || "").trim();
      const isAvailable =
        req.body.isAvailable === undefined
          ? true
          : req.body.isAvailable === true ||
            req.body.isAvailable === "true" ||
            req.body.isAvailable === "on";

      const errors = [];
      if (fullName.length < 2) errors.push("Doctor full name is required.");
      if (!isValidEmail(email)) errors.push("Please enter a valid email address.");
      if (!isValidPhone(phone)) errors.push("Please enter a valid phone number.");
      const pwCheck = validatePasswordStrength(password);
      if (!pwCheck.valid) errors.push(pwCheck.message);

      const dept = mongoose.Types.ObjectId.isValid(departmentId)
        ? await Department.findById(departmentId)
        : null;
      if (!dept) errors.push("Please select a valid department.");
      if (qualification.length < 2) errors.push("Qualification is required.");
      if (!Number.isFinite(experienceYears) || experienceYears < 0) {
        errors.push("Experience years must be 0 or greater.");
      }
      if (!Number.isFinite(consultationFee) || consultationFee < 0) {
        errors.push("Consultation fee must be 0 or greater.");
      }
      if (errors.length === 0 && (await User.findOne({ email }))) {
        errors.push("A user with this email already exists.");
      }

      if (errors.length > 0) {
        return res
          .status(400)
          .json({ success: false, message: errors[0], errors });
      }

      let profilePhoto = "/images/default-doctor.svg";
      let profilePhotoPublicId = null;
      if (req.file) {
        const uploaded = await uploadDoctorImage(req.file, config);
        if (uploaded) {
          profilePhoto = uploaded.url;
          profilePhotoPublicId = uploaded.publicId;
        }
      }

      const user = new User({
        fullName,
        email,
        phone,
        role: "doctor",
        isActive: true,
        passwordHash: "pending",
      });
      await user.setPassword(password);
      await user.save();

      let doctor;
      try {
        doctor = await Doctor.create({
          user: user._id,
          department: dept._id,
          qualification,
          experienceYears: Math.floor(experienceYears),
          consultationFee,
          profilePhoto,
          profilePhotoPublicId,
          bio,
          isAvailable,
        });

        const defaultDays = [0, 1, 2, 3, 4].map((dayOfWeek) => ({
          doctor: doctor._id,
          dayOfWeek,
          startTime: "09:00",
          endTime: "17:00",
          slotDurationMinutes: 30,
          isActive: true,
        }));
        await DoctorAvailability.insertMany(defaultDays);
      } catch (err) {
        await User.findByIdAndDelete(user._id);
        throw err;
      }

      const populated = await Doctor.findById(doctor._id)
        .populate("user", "fullName email phone isActive")
        .populate("department", "name code")
        .lean();

      return res.status(201).json({
        success: true,
        message: `Dr. ${fullName} added successfully.`,
        data: { doctor: mapDoctorAlias(populated) },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.put("/doctors/:id", uploadPhoto, async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }

      const doctor = await Doctor.findById(req.params.id);
      if (!doctor) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }
      const user = await User.findById(doctor.user).select("+passwordHash");

      const fullName = String(req.body.fullName || "").trim();
      const email = String(req.body.email || "").trim().toLowerCase();
      const phone = String(req.body.phone || "").trim();
      const departmentId = String(
        req.body.departmentId || req.body.specializationId || ""
      ).trim();
      const qualification = String(req.body.qualification || "").trim();
      const experienceYears = Number(req.body.experienceYears);
      const consultationFee = Number(req.body.consultationFee);
      const bio = String(req.body.bio || "").trim();
      const isAvailable =
        req.body.isAvailable === true ||
        req.body.isAvailable === "true" ||
        req.body.isAvailable === "on";
      const isActive =
        req.body.isActive === undefined
          ? user.isActive
          : req.body.isActive === true ||
            req.body.isActive === "true" ||
            req.body.isActive === "on";
      const newPassword = String(req.body.password || "");

      const errors = [];
      if (fullName.length < 2) errors.push("Doctor full name is required.");
      if (!isValidEmail(email)) errors.push("Valid email is required.");
      if (!isValidPhone(phone)) errors.push("Valid phone number is required.");

      const dept = mongoose.Types.ObjectId.isValid(departmentId)
        ? await Department.findById(departmentId)
        : null;
      if (!dept) errors.push("Valid department is required.");
      if (qualification.length < 2) errors.push("Qualification is required.");
      if (!Number.isFinite(experienceYears) || experienceYears < 0) {
        errors.push("Experience years must be 0 or greater.");
      }
      if (!Number.isFinite(consultationFee) || consultationFee < 0) {
        errors.push("Consultation fee must be 0 or greater.");
      }

      const existingEmailUser = await User.findOne({
        email,
        _id: { $ne: user._id },
      });
      if (existingEmailUser) {
        errors.push("Another account already uses this email.");
      }

      if (newPassword) {
        const pwCheck = validatePasswordStrength(newPassword);
        if (!pwCheck.valid) errors.push(pwCheck.message);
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

      user.fullName = fullName;
      user.email = email;
      user.phone = phone;
      user.isActive = isActive;
      if (newPassword) {
        await user.setPassword(newPassword);
      }
      await user.save();

      doctor.department = dept._id;
      doctor.qualification = qualification;
      doctor.experienceYears = Math.floor(experienceYears);
      doctor.consultationFee = consultationFee;
      doctor.bio = bio;
      doctor.isAvailable = isAvailable;
      await doctor.save();

      const populated = await Doctor.findById(doctor._id)
        .populate("user", "fullName email phone isActive")
        .populate("department", "name code")
        .lean();

      return res.json({
        success: true,
        message: `Dr. ${fullName}'s profile updated successfully.`,
        data: { doctor: mapDoctorAlias(populated) },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/doctors/:id/toggle-status", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }
      const doctor = await Doctor.findById(req.params.id);
      if (!doctor) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }
      const user = await User.findById(doctor.user);
      user.isActive = !user.isActive;
      await user.save();
      if (!user.isActive) {
        doctor.isAvailable = false;
        await doctor.save();
      }
      const stateLabel = user.isActive ? "activated" : "deactivated";
      return res.json({
        success: true,
        message: `Dr. ${user.fullName}'s account has been ${stateLabel}.`,
        data: { isActive: user.isActive, isAvailable: doctor.isAvailable },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.delete("/doctors/:id", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }
      const doctor = await Doctor.findById(req.params.id).populate(
        "user",
        "fullName"
      );
      if (!doctor) {
        return res
          .status(404)
          .json({ success: false, message: "Doctor not found." });
      }

      // Safeguard: block deletion if doctor has active Pending/Confirmed appointments unless force=true
      const activeCount = await Appointment.countDocuments({
        doctor: doctor._id,
        status: { $in: [Appointment.STATUS_PENDING, Appointment.STATUS_CONFIRMED] },
      });
      if (activeCount > 0 && req.query.force !== "true") {
        return res.status(400).json({
          success: false,
          message: `Cannot delete Dr. ${doctor.user?.fullName}: ${activeCount} active pending/confirmed appointment(s) exist. Cancel/complete them or deactivate the doctor instead.`,
        });
      }

      const name = doctor.user?.fullName || "Doctor";
      if (doctor.profilePhotoPublicId) {
        await deleteCloudinaryImage(doctor.profilePhotoPublicId, config);
      }
      await Promise.all([
        Appointment.deleteMany({ doctor: doctor._id }),
        Prescription.deleteMany({ doctor: doctor._id }),
        MedicalRecord.deleteMany({ doctor: doctor._id }),
        Payment.deleteMany({ doctor: doctor._id }),
        DoctorAvailability.deleteMany({ doctor: doctor._id }),
        Doctor.findByIdAndDelete(doctor._id),
        doctor.user ? User.findByIdAndDelete(doctor.user._id) : Promise.resolve(),
      ]);

      return res.json({
        success: true,
        message: `Dr. ${name} and associated records have been removed.`,
      });
    } catch (err) {
      return next(err);
    }
  });

  // 3. Patients Management
  router.get("/patients", async (req, res, next) => {
    try {
      const q = String(req.query.q || "").trim();
      const gender = String(req.query.gender || "").trim();
      const bloodGroup = String(req.query.bloodGroup || "").trim();
      const status = String(req.query.status || "all").trim();
      const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
      const limit = Math.max(
        1,
        Math.min(
          50,
          parseInt(req.query.limit || String(config.itemsPerPage), 10) ||
            config.itemsPerPage
        )
      );

      const filter = {};
      if (["Male", "Female", "Other"].includes(gender)) {
        filter.gender = gender;
      }
      if (bloodGroup) {
        filter.bloodGroup = bloodGroup;
      }

      const userFilter = { role: "patient" };
      if (status === "active") userFilter.isActive = true;
      if (status === "inactive") userFilter.isActive = false;

      if (q) {
        const regex = new RegExp(escapeRegex(q), "i");
        userFilter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
      }

      if (q || status === "active" || status === "inactive") {
        const matchedUsers = await User.find(userFilter).select("_id").lean();
        filter.user = { $in: matchedUsers.map((u) => u._id) };
      }

      const [total, patients] = await Promise.all([
        Patient.countDocuments(filter),
        Patient.find(filter)
          .populate("user", "fullName email phone isActive createdAt")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean({ virtuals: true }),
      ]);

      const patientIds = patients.map((p) => p._id);
      const countsAgg =
        patientIds.length > 0
          ? await Appointment.aggregate([
              { $match: { patient: { $in: patientIds } } },
              { $group: { _id: "$patient", count: { $sum: 1 } } },
            ])
          : [];
      const countMap = new Map(
        countsAgg.map((row) => [String(row._id), row.count])
      );

      const enrichedPatients = patients.map((p) => ({
        ...p,
        appointmentCount: countMap.get(String(p._id)) || 0,
      }));

      return res.json({
        success: true,
        data: {
          patients: enrichedPatients,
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

  router.get("/patients/:id", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Patient not found." });
      }
      const patient = await Patient.findById(req.params.id)
        .populate("user", "fullName email phone isActive createdAt")
        .lean({ virtuals: true });
      if (!patient) {
        return res
          .status(404)
          .json({ success: false, message: "Patient not found." });
      }

      const [appointmentsRaw, prescriptions, medicalRecords, paymentsRaw] =
        await Promise.all([
          Appointment.find({ patient: patient._id })
            .populate({
              path: "doctor",
              populate: [
                { path: "user", select: "fullName email phone" },
                { path: "department", select: "name" },
              ],
            })
            .sort({ appointmentDate: -1, appointmentTime: -1 })
            .lean(),
          Prescription.find({ patient: patient._id })
            .sort({ issuedAt: -1 })
            .lean(),
          MedicalRecord.find({ patient: patient._id })
            .sort({ recordedAt: -1 })
            .lean(),
          Payment.find({ patient: patient._id }).sort({ createdAt: -1 }).lean(),
        ]);

      return res.json({
        success: true,
        data: {
          patient,
          appointments: appointmentsRaw.map(mapDoctorAlias),
          prescriptions,
          medicalRecords,
          payments: paymentsRaw.map(sanitizePayment),
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/patients/:id/toggle-status", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Patient not found." });
      }
      const patient = await Patient.findById(req.params.id);
      if (!patient) {
        return res
          .status(404)
          .json({ success: false, message: "Patient not found." });
      }
      const user = await User.findById(patient.user);
      user.isActive = !user.isActive;
      await user.save();
      const stateLabel = user.isActive ? "activated" : "deactivated";
      return res.json({
        success: true,
        message: `Patient ${user.fullName} has been ${stateLabel}.`,
        data: { isActive: user.isActive },
      });
    } catch (err) {
      return next(err);
    }
  });

  // 4. Appointments Management (with dateFrom / dateTo filtering)
  router.get("/appointments", async (req, res, next) => {
    try {
      const statusFilter = String(req.query.status || "all").trim();
      const doctorId = String(req.query.doctorId || "").trim();
      const dateFrom = String(req.query.dateFrom || "").trim();
      const dateTo = String(req.query.dateTo || "").trim();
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

      const filter = {};
      if (Appointment.ALL_STATUSES.includes(statusFilter)) {
        filter.status = statusFilter;
      }
      if (doctorId && mongoose.Types.ObjectId.isValid(doctorId)) {
        filter.doctor = doctorId;
      }
      if (dateFrom || dateTo) {
        filter.appointmentDate = {};
        const pFrom = parseDateOnly(dateFrom);
        const pTo = parseDateOnly(dateTo);
        if (pFrom) filter.appointmentDate.$gte = pFrom.iso;
        if (pTo) filter.appointmentDate.$lte = pTo.iso;
        if (Object.keys(filter.appointmentDate).length === 0) {
          delete filter.appointmentDate;
        }
      }

      if (q) {
        const regex = new RegExp(escapeRegex(q), "i");
        const matchedUsers = await User.find({ fullName: regex })
          .select("_id")
          .lean();
        const userIds = matchedUsers.map((u) => u._id);
        const [matchedPatients, matchedDoctors] = await Promise.all([
          Patient.find({ user: { $in: userIds } })
            .select("_id")
            .lean(),
          Doctor.find({ user: { $in: userIds } })
            .select("_id")
            .lean(),
        ]);

        filter.$or = [
          { appointmentCode: regex },
          { patient: { $in: matchedPatients.map((p) => p._id) } },
          { doctor: { $in: matchedDoctors.map((d) => d._id) } },
        ];
      }

      const [total, appointmentsRaw, doctors] = await Promise.all([
        Appointment.countDocuments(filter),
        Appointment.find(filter)
          .populate({
            path: "patient",
            populate: { path: "user", select: "fullName email phone" },
          })
          .populate({
            path: "doctor",
            populate: [
              { path: "user", select: "fullName email phone" },
              { path: "department", select: "name" },
            ],
          })
          .sort({ appointmentDate: -1, appointmentTime: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Doctor.find()
          .populate("user", "fullName")
          .sort({ createdAt: -1 })
          .lean(),
      ]);

      return res.json({
        success: true,
        data: {
          appointments: appointmentsRaw.map(mapDoctorAlias),
          doctors,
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

  router.patch("/appointments/:id/status", async (req, res, next) => {
    try {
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
            { path: "department", select: "name" },
          ],
        });

      if (!appt) {
        return res
          .status(404)
          .json({ success: false, message: "Appointment not found." });
      }

      const newStatus = String(req.body.status || "").trim();
      if (!Appointment.ALL_STATUSES.includes(newStatus)) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid appointment status." });
      }

      appt.status = newStatus;
      const notes = String(req.body.doctorNotes || "").trim();
      if (notes) {
        appt.doctorNotes = notes;
      }
      await appt.save();

      await sendAppointmentNotification(config, appt, newStatus.toLowerCase());

      return res.json({
        success: true,
        message: `Appointment ${appt.appointmentCode} updated to ${newStatus}.`,
        data: { appointment: appt },
      });
    } catch (err) {
      return next(err);
    }
  });

  // 5. Departments CRUD (+ /specializations aliases)
  async function listDepartments(_req, res, next) {
    try {
      const [departments, countsAgg] = await Promise.all([
        Department.find().sort({ name: 1 }).lean(),
        Doctor.aggregate([
          { $group: { _id: "$department", count: { $sum: 1 } } },
        ]),
      ]);
      const countMap = new Map(
        countsAgg.map((row) => [String(row._id), row.count])
      );
      const enriched = departments.map((d) => ({
        ...d,
        doctorCount: countMap.get(String(d._id)) || 0,
      }));

      return res.json({
        success: true,
        data: {
          departments: enriched,
          specializations: enriched,
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getDepartmentDetail(req, res, next) {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Department not found." });
      }
      const department = await Department.findById(req.params.id).lean();
      if (!department) {
        return res
          .status(404)
          .json({ success: false, message: "Department not found." });
      }
      const doctors = await Doctor.find({ department: department._id })
        .populate("user", "fullName email phone isActive")
        .lean();
      const apptCount =
        doctors.length > 0
          ? await Appointment.countDocuments({
              doctor: { $in: doctors.map((d) => d._id) },
            })
          : 0;

      return res.json({
        success: true,
        data: {
          department,
          doctors,
          appointmentCount: apptCount,
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  async function createDepartment(req, res, next) {
    try {
      const name = String(req.body.name || "").trim();
      const code = String(req.body.code || "").trim().toUpperCase();
      const description = String(req.body.description || "").trim();
      const iconClass =
        String(req.body.iconClass || "bi-heart-pulse").trim() ||
        "bi-heart-pulse";

      if (name.length < 2) {
        return res.status(400).json({
          success: false,
          message: "Department name must be at least 2 characters.",
        });
      }

      const existing = await Department.findOne({
        name: new RegExp(`^${escapeRegex(name)}$`, "i"),
      });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: "A department with that name already exists.",
        });
      }

      const dept = await Department.create({
        name,
        code,
        description,
        iconClass,
        isActive: true,
      });

      return res.status(201).json({
        success: true,
        message: `Department '${name}' created.`,
        data: { department: dept, specialization: dept },
      });
    } catch (err) {
      return next(err);
    }
  }

  async function updateDepartment(req, res, next) {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Department not found." });
      }
      const dept = await Department.findById(req.params.id);
      if (!dept) {
        return res
          .status(404)
          .json({ success: false, message: "Department not found." });
      }
      if (req.body.name !== undefined) {
        dept.name = String(req.body.name).trim();
      }
      if (req.body.code !== undefined) {
        dept.code = String(req.body.code).trim().toUpperCase();
      }
      if (req.body.description !== undefined) {
        dept.description = String(req.body.description).trim();
      }
      if (req.body.iconClass !== undefined) {
        dept.iconClass = String(req.body.iconClass).trim();
      }
      await dept.save();
      return res.json({
        success: true,
        message: `Department '${dept.name}' updated.`,
        data: { department: dept, specialization: dept },
      });
    } catch (err) {
      return next(err);
    }
  }

  async function toggleDepartment(req, res, next) {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Department not found." });
      }
      const dept = await Department.findById(req.params.id);
      if (!dept) {
        return res
          .status(404)
          .json({ success: false, message: "Department not found." });
      }
      dept.isActive = !dept.isActive;
      await dept.save();
      return res.json({
        success: true,
        message: `Department '${dept.name}' updated.`,
        data: { department: dept, specialization: dept },
      });
    } catch (err) {
      return next(err);
    }
  }

  async function deleteDepartment(req, res, next) {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "Department not found." });
      }
      const assignedDoctors = await Doctor.countDocuments({
        department: req.params.id,
      });
      if (assignedDoctors > 0) {
        return res.status(400).json({
          success: false,
          message:
            "Cannot delete department while doctors are assigned to it. Reassign or deactivate it instead.",
        });
      }
      const deleted = await Department.findByIdAndDelete(req.params.id);
      if (!deleted) {
        return res
          .status(404)
          .json({ success: false, message: "Department not found." });
      }
      return res.json({
        success: true,
        message: `Department '${deleted.name}' deleted.`,
      });
    } catch (err) {
      return next(err);
    }
  }

  router.get("/departments", listDepartments);
  router.get("/departments/:id", getDepartmentDetail);
  router.post("/departments", createDepartment);
  router.put("/departments/:id", updateDepartment);
  router.patch("/departments/:id/toggle", toggleDepartment);
  router.delete("/departments/:id", deleteDepartment);

  router.get("/specializations", listDepartments);
  router.post("/specializations", createDepartment);
  router.patch("/specializations/:id/toggle", toggleDepartment);

  // 6. Payments Management & CSV Report
  router.get("/payments", async (req, res, next) => {
    try {
      const statusFilter = String(req.query.status || "all").trim();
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

      const filter = {};
      if (Payment.PAYMENT_STATUSES.includes(statusFilter)) {
        filter.status = statusFilter;
      }

      if (q) {
        const regex = new RegExp(escapeRegex(q), "i");
        const matchedUsers = await User.find({ fullName: regex })
          .select("_id")
          .lean();
        const matchedPatients = await Patient.find({
          user: { $in: matchedUsers.map((u) => u._id) },
        })
          .select("_id")
          .lean();
        filter.$or = [
          { paymentCode: regex },
          { patient: { $in: matchedPatients.map((p) => p._id) } },
        ];
      }

      const [total, paymentsRaw, summaryAgg] = await Promise.all([
        Payment.countDocuments(filter),
        Payment.find(filter)
          .populate("appointment", "appointmentCode appointmentDate appointmentTime status")
          .populate({
            path: "patient",
            populate: { path: "user", select: "fullName email" },
          })
          .populate({
            path: "doctor",
            populate: [
              { path: "user", select: "fullName" },
              { path: "department", select: "name" },
            ],
          })
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Payment.aggregate([
          {
            $group: {
              _id: "$status",
              amount: { $sum: "$amount" },
              count: { $sum: 1 },
            },
          },
        ]),
      ]);

      const summary = { totalPaid: 0, totalPending: 0, totalRefunded: 0 };
      for (const s of summaryAgg) {
        if (s._id === "Paid") summary.totalPaid = Number(s.amount || 0);
        if (s._id === "Pending") summary.totalPending = Number(s.amount || 0);
        if (s._id === "Refunded") summary.totalRefunded = Number(s.amount || 0);
      }

      return res.json({
        success: true,
        data: {
          payments: paymentsRaw.map(sanitizePayment),
          totalPaid: summary.totalPaid,
          summary,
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

  router.get("/payments/export.csv", async (_req, res, next) => {
    try {
      const payments = await Payment.find()
        .populate("appointment", "appointmentCode appointmentDate")
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email" },
        })
        .populate({
          path: "doctor",
          populate: { path: "user", select: "fullName" },
        })
        .sort({ createdAt: -1 })
        .lean();

      const lines = [
        [
          "Payment Code",
          "Appointment Code",
          "Patient Name",
          "Patient Email",
          "Doctor Name",
          "Amount",
          "Currency",
          "Method",
          "Status",
          "Paid At",
        ]
          .map(escapeCsvCell)
          .join(","),
      ];

      for (const p of payments) {
        lines.push(
          [
            p.paymentCode,
            p.appointment?.appointmentCode || "",
            p.patient?.user?.fullName || "",
            p.patient?.user?.email || "",
            `Dr. ${p.doctor?.user?.fullName || ""}`,
            Number(p.amount || 0).toFixed(2),
            p.currency || "INR",
            p.paymentMethod,
            p.status,
            p.paidAt ? new Date(p.paidAt).toISOString() : "",
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=hospital_payments_report.csv"
      );
      return res.status(200).send(lines.join("\r\n") + "\r\n");
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/payments/:id", async (req, res, next) => {
    try {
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

      if (req.body.status !== undefined) {
        if (!Payment.PAYMENT_STATUSES.includes(req.body.status)) {
          return res
            .status(400)
            .json({ success: false, message: "Invalid payment status." });
        }
        payment.status = req.body.status;
        if (req.body.status === "Paid" && !payment.paidAt) {
          payment.paidAt = new Date();
        }
      }
      if (req.body.paymentMethod !== undefined) {
        if (!Payment.PAYMENT_METHODS.includes(req.body.paymentMethod)) {
          return res
            .status(400)
            .json({ success: false, message: "Invalid payment method." });
        }
        payment.paymentMethod = req.body.paymentMethod;
      }
      if (req.body.notes !== undefined) {
        payment.notes = String(req.body.notes).trim();
      }

      await payment.save();
      return res.json({
        success: true,
        message: `Payment ${payment.paymentCode} updated.`,
        data: { payment: sanitizePayment(payment.toObject()) },
      });
    } catch (err) {
      return next(err);
    }
  });

  // 7. User & Role Management
  router.get("/users", async (req, res, next) => {
    try {
      const q = String(req.query.q || "").trim();
      const role = String(req.query.role || "all").trim();
      const status = String(req.query.status || "all").trim();
      const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
      const limit = Math.max(
        1,
        Math.min(
          50,
          parseInt(req.query.limit || String(config.itemsPerPage), 10) ||
            config.itemsPerPage
        )
      );

      const filter = {};
      if (["admin", "doctor", "patient"].includes(role)) {
        filter.role = role;
      }
      if (status === "active") filter.isActive = true;
      if (status === "inactive") filter.isActive = false;

      if (q) {
        const regex = new RegExp(escapeRegex(q), "i");
        filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
      }

      const [total, users, roleCountsAgg] = await Promise.all([
        User.countDocuments(filter),
        User.find(filter)
          .select("-passwordHash")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      ]);

      const roleCounts = { admin: 0, doctor: 0, patient: 0 };
      for (const r of roleCountsAgg) {
        roleCounts[r._id] = r.count;
      }

      return res.json({
        success: true,
        data: {
          users,
          roleCounts,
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

  router.post("/users", async (req, res, next) => {
    try {
      const fullName = String(req.body.fullName || "").trim();
      const email = String(req.body.email || "").trim().toLowerCase();
      const phone = String(req.body.phone || "").trim();
      const password = String(req.body.password || "");
      const role = String(req.body.role || "admin").trim();

      if (role !== "admin") {
        return res.status(400).json({
          success: false,
          message:
            "Use Doctor Management to create Doctor accounts or public Registration for Patients. Only Admin accounts are created directly here.",
        });
      }

      const errors = [];
      if (fullName.length < 2) errors.push("Full name must be at least 2 characters.");
      if (!isValidEmail(email)) errors.push("Please enter a valid email address.");
      if (!isValidPhone(phone)) errors.push("Please enter a valid phone number.");
      const pwCheck = validatePasswordStrength(password);
      if (!pwCheck.valid) errors.push(pwCheck.message);

      if (errors.length === 0 && (await User.findOne({ email }))) {
        errors.push("An account with this email already exists.");
      }

      if (errors.length > 0) {
        return res
          .status(400)
          .json({ success: false, message: errors[0], errors });
      }

      const user = new User({
        fullName,
        email,
        phone,
        role: "admin",
        isActive: true,
        passwordHash: "pending",
      });
      await user.setPassword(password);
      await user.save();

      return res.status(201).json({
        success: true,
        message: `Admin account created for ${user.email}.`,
        data: {
          user: {
            _id: user._id,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            isActive: user.isActive,
          },
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/users/:id/toggle-status", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "User not found." });
      }
      if (String(req.params.id) === String(req.user._id)) {
        return res.status(400).json({
          success: false,
          message: "You cannot deactivate your own active admin session.",
        });
      }
      const user = await User.findById(req.params.id).select("-passwordHash");
      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: "User not found." });
      }
      user.isActive = !user.isActive;
      await user.save();

      if (user.role === "doctor" && !user.isActive) {
        await Doctor.updateOne({ user: user._id }, { isAvailable: false });
      }

      return res.json({
        success: true,
        message: `${user.fullName} has been ${
          user.isActive ? "activated" : "deactivated"
        }.`,
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch("/users/:id/role", async (req, res, next) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res
          .status(404)
          .json({ success: false, message: "User not found." });
      }
      if (String(req.params.id) === String(req.user._id)) {
        return res.status(400).json({
          success: false,
          message: "You cannot modify your own role while signed in.",
        });
      }
      const newRole = String(req.body.role || "").trim();
      if (!["admin", "doctor", "patient"].includes(newRole)) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid user role." });
      }

      const user = await User.findById(req.params.id).select("-passwordHash");
      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: "User not found." });
      }

      if (newRole === "doctor") {
        const hasDoctor = await Doctor.findOne({ user: user._id });
        if (!hasDoctor) {
          return res.status(400).json({
            success: false,
            message:
              "Cannot assign 'doctor' role without a Doctor clinical profile. Create via Add Doctor instead.",
          });
        }
      }
      if (newRole === "patient") {
        const hasPatient = await Patient.findOne({ user: user._id });
        if (!hasPatient) {
          return res.status(400).json({
            success: false,
            message:
              "Cannot assign 'patient' role without a Patient profile.",
          });
        }
      }

      user.role = newRole;
      await user.save();

      return res.json({
        success: true,
        message: `Updated ${user.fullName}'s role to ${newRole}.`,
        data: { user },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/prescriptions", async (_req, res, next) => {
    try {
      const prescriptions = await Prescription.find()
        .populate("appointment", "appointmentCode appointmentDate")
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email" },
        })
        .populate({
          path: "doctor",
          populate: { path: "user", select: "fullName" },
        })
        .sort({ issuedAt: -1 })
        .limit(100)
        .lean();
      return res.json({ success: true, data: { prescriptions } });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/medical-records", async (_req, res, next) => {
    try {
      const records = await MedicalRecord.find()
        .populate("appointment", "appointmentCode appointmentDate")
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email" },
        })
        .populate({
          path: "doctor",
          populate: { path: "user", select: "fullName" },
        })
        .sort({ recordedAt: -1 })
        .limit(100)
        .lean();
      return res.json({ success: true, data: { records } });
    } catch (err) {
      return next(err);
    }
  });

  // 8. Reports & Analytics (Real MongoDB Metrics & Trends)
  router.get("/reports", async (req, res, next) => {
    try {
      const startStr = String(req.query.startDate || "").trim();
      const endStr = String(req.query.endDate || "").trim();

      const today = new Date();
      const defaultStart = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - 30
      );
      const defaultEnd = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + 30
      );

      let startDate = toLocalIsoDate(defaultStart);
      let endDate = toLocalIsoDate(defaultEnd);

      if (startStr) {
        const p = parseDateOnly(startStr);
        if (p) startDate = p.iso;
      }
      if (endStr) {
        const p = parseDateOnly(endStr);
        if (p) endDate = p.iso;
      }

      const [filteredAppts, totalPatients, activePatientUsers, genderAgg] =
        await Promise.all([
          Appointment.find({
            appointmentDate: { $gte: startDate, $lte: endDate },
          })
            .populate({
              path: "doctor",
              populate: [
                { path: "user", select: "fullName" },
                { path: "department", select: "name" },
              ],
            })
            .sort({ appointmentDate: 1 })
            .lean(),
          Patient.countDocuments(),
          User.countDocuments({ role: "patient", isActive: true }),
          Patient.aggregate([
            { $group: { _id: "$gender", count: { $sum: 1 } } },
          ]),
        ]);

      const apptIds = filteredAppts.map((a) => a._id);
      const paidPayments =
        apptIds.length > 0
          ? await Payment.find({
              appointment: { $in: apptIds },
              status: "Paid",
            }).lean()
          : [];
      const paidMap = new Map(
        paidPayments.map((p) => [String(p.appointment), Number(p.amount || 0)])
      );

      const statusSummary = {
        Pending: 0,
        Confirmed: 0,
        Completed: 0,
        Cancelled: 0,
        Rejected: 0,
      };
      const doctorSummary = {};
      const dateTrendMap = {};
      let estimatedRevenue = 0;
      let actualPaidRevenue = 0;

      for (const appt of filteredAppts) {
        statusSummary[appt.status] = (statusSummary[appt.status] || 0) + 1;

        if (!dateTrendMap[appt.appointmentDate]) {
          dateTrendMap[appt.appointmentDate] = {
            date: appt.appointmentDate,
            total: 0,
            completed: 0,
            revenue: 0,
          };
        }
        dateTrendMap[appt.appointmentDate].total += 1;
        if (appt.status === Appointment.STATUS_COMPLETED) {
          dateTrendMap[appt.appointmentDate].completed += 1;
        }

        if (!appt.doctor) continue;
        const docKey = String(appt.doctor._id);
        const fee = Number(appt.doctor.consultationFee || 0);
        if (!doctorSummary[docKey]) {
          doctorSummary[docKey] = {
            name: appt.doctor.user?.fullName || "Unknown",
            specialization: appt.doctor.department?.name || "General",
            fee,
            total: 0,
            completed: 0,
            confirmed: 0,
            pending: 0,
            paidRevenue: 0,
          };
        }
        doctorSummary[docKey].total += 1;

        const paidAmt = paidMap.get(String(appt._id));
        if (paidAmt !== undefined) {
          actualPaidRevenue += paidAmt;
          estimatedRevenue += paidAmt;
          doctorSummary[docKey].paidRevenue += paidAmt;
          dateTrendMap[appt.appointmentDate].revenue += paidAmt;
        } else if (appt.status === Appointment.STATUS_COMPLETED) {
          estimatedRevenue += fee;
        }

        if (appt.status === Appointment.STATUS_COMPLETED) {
          doctorSummary[docKey].completed += 1;
        } else if (appt.status === Appointment.STATUS_CONFIRMED) {
          doctorSummary[docKey].confirmed += 1;
        } else if (appt.status === Appointment.STATUS_PENDING) {
          doctorSummary[docKey].pending += 1;
        }
      }

      const doctorRows = Object.values(doctorSummary).map((row) => ({
        ...row,
        completionRate:
          row.total > 0 ? Math.round((row.completed / row.total) * 100) : 0,
      }));

      return res.json({
        success: true,
        data: {
          startDate,
          endDate,
          totalInRange: filteredAppts.length,
          estimatedRevenue,
          actualPaidRevenue,
          statusSummary,
          doctorRows,
          appointmentTrends: Object.values(dateTrendMap),
          patientStats: {
            totalPatients,
            activePatients: activePatientUsers,
            genderBreakdown: genderAgg.map((g) => ({
              name: g._id,
              value: g.count,
            })),
          },
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get("/reports/export.csv", async (_req, res, next) => {
    try {
      const appts = await Appointment.find()
        .populate({
          path: "patient",
          populate: { path: "user", select: "fullName email" },
        })
        .populate({
          path: "doctor",
          populate: [
            { path: "user", select: "fullName" },
            { path: "department", select: "name" },
          ],
        })
        .sort({ appointmentDate: -1, appointmentTime: -1 })
        .lean();

      const lines = [
        [
          "Appointment Code",
          "Patient Name",
          "Patient Email",
          "Doctor Name",
          "Department",
          "Date",
          "Time",
          "Status",
          "Consultation Fee",
          "Reason",
        ]
          .map(escapeCsvCell)
          .join(","),
      ];

      for (const appt of appts) {
        lines.push(
          [
            appt.appointmentCode,
            appt.patient?.user?.fullName || "",
            appt.patient?.user?.email || "",
            `Dr. ${appt.doctor?.user?.fullName || ""}`,
            appt.doctor?.department?.name || "",
            appt.appointmentDate,
            appt.appointmentTime,
            appt.status,
            Number(appt.doctor?.consultationFee || 0).toFixed(2),
            appt.reason,
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=hospital_appointments_report.csv"
      );
      return res.status(200).send(lines.join("\r\n") + "\r\n");
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createAdminRouter,
};
