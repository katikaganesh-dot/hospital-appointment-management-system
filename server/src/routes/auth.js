const express = require("express");
const { User, Patient, Doctor } = require("../models");
const { signToken, createAuthMiddleware } = require("../middleware/auth");
const { createRateLimiter } = require("../middleware/rateLimiter");
const {
  isValidEmail,
  isValidPhone,
  validatePasswordStrength,
} = require("../utils/validators");
const { parseDateOnly, toLocalIsoDate } = require("../utils/slots");

function createAuthRouter(config) {
  const router = express.Router();
  const { authenticate } = createAuthMiddleware(config);
  const loginLimiter = createRateLimiter(config, { max: 15 });
  const registerLimiter = createRateLimiter(config, { max: 10 });

  router.post("/register", registerLimiter, async (req, res, next) => {
    try {
      const fullName = String(req.body.fullName || "").trim();
      const email = String(req.body.email || "").trim().toLowerCase();
      const phone = String(req.body.phone || "").trim();
      const dateOfBirth = String(req.body.dateOfBirth || "").trim();
      const gender = String(req.body.gender || "").trim();
      const address = String(req.body.address || "").trim();
      const bloodGroup = String(req.body.bloodGroup || "").trim() || null;
      const emergencyContact =
        String(req.body.emergencyContact || "").trim() || null;
      const password = String(req.body.password || "");
      const confirmPassword = String(req.body.confirmPassword || "");

      const errors = [];
      if (fullName.length < 2) {
        errors.push("Full name must be at least 2 characters.");
      }
      if (!isValidEmail(email)) {
        errors.push("Please enter a valid email address.");
      }
      if (!isValidPhone(phone)) {
        errors.push("Please enter a valid phone number (7-20 digits/symbols).");
      }
      if (!["Male", "Female", "Other"].includes(gender)) {
        errors.push("Please select a valid gender.");
      }
      if (address.length < 5) {
        errors.push("Please provide your residential address.");
      }

      const parsedDob = parseDateOnly(dateOfBirth);
      if (!parsedDob) {
        errors.push("Valid date of birth (YYYY-MM-DD) is required.");
      } else if (parsedDob.iso >= toLocalIsoDate()) {
        errors.push("Date of birth must be in the past.");
      } else if (parsedDob.year < 1900) {
        errors.push("Please enter a valid date of birth.");
      }

      if (emergencyContact && !isValidPhone(emergencyContact)) {
        errors.push("Emergency contact number format is invalid.");
      }

      const pwCheck = validatePasswordStrength(password);
      if (!pwCheck.valid) {
        errors.push(pwCheck.message);
      }
      if (confirmPassword && password !== confirmPassword) {
        errors.push("Passwords do not match.");
      }

      if (errors.length > 0) {
        return res.status(400).json({
          success: false,
          message: errors[0],
          errors,
        });
      }

      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: "An account with this email is already registered.",
        });
      }

      const user = new User({
        fullName,
        email,
        phone,
        role: "patient",
        isActive: true,
        passwordHash: "pending",
      });
      await user.setPassword(password);
      await user.save();

      let patient;
      try {
        patient = await Patient.create({
          user: user._id,
          dateOfBirth: parsedDob.iso,
          gender,
          address,
          bloodGroup,
          emergencyContact,
        });
      } catch (err) {
        await User.findByIdAndDelete(user._id);
        throw err;
      }

      const token = signToken(user, config);
      return res.status(201).json({
        success: true,
        message: "Registration successful!",
        data: {
          token,
          user: {
            _id: user._id,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            isActive: user.isActive,
          },
          patient,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

  async function handleLogin(req, res, next, requiredRole = null) {
    try {
      const email = String(req.body.email || "").trim().toLowerCase();
      const password = String(req.body.password || "");

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Please enter both email and password.",
        });
      }

      const user = await User.findOne({ email }).select("+passwordHash");
      if (!user || !(await user.comparePassword(password))) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password. Please try again.",
        });
      }

      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message:
            "Your account has been deactivated by the administrator. Please contact support.",
        });
      }

      if (requiredRole && user.role !== requiredRole) {
        const label =
          requiredRole.charAt(0).toUpperCase() + requiredRole.slice(1);
        return res.status(403).json({
          success: false,
          message: `Access denied. Only authorized ${label} accounts can sign in here.`,
        });
      }

      let profile = null;
      if (user.role === "patient") {
        profile = await Patient.findOne({ user: user._id });
      } else if (user.role === "doctor") {
        profile = await Doctor.findOne({ user: user._id }).populate(
          "department",
          "name code iconClass"
        );
      }

      const token = signToken(user, config);
      return res.json({
        success: true,
        message: `Welcome back, ${user.fullName}!`,
        data: {
          token,
          user: {
            _id: user._id,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            isActive: user.isActive,
          },
          profile,
        },
      });
    } catch (err) {
      return next(err);
    }
  }

  router.post("/login", loginLimiter, (req, res, next) =>
    handleLogin(req, res, next, null)
  );
  router.post("/admin/login", loginLimiter, (req, res, next) =>
    handleLogin(req, res, next, "admin")
  );
  router.post("/patient/login", loginLimiter, (req, res, next) =>
    handleLogin(req, res, next, "patient")
  );

  router.get("/me", authenticate, (req, res) => {
    return res.json({
      success: true,
      data: {
        user: {
          _id: req.user._id,
          fullName: req.user.fullName,
          email: req.user.email,
          phone: req.user.phone,
          role: req.user.role,
          isActive: req.user.isActive,
        },
        profile: req.patientProfile || req.doctorProfile || null,
      },
    });
  });

  return router;
}

module.exports = {
  createAuthRouter,
};
