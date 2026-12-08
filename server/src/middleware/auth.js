const jwt = require("jsonwebtoken");
const { User, Patient, Doctor } = require("../models");

function signToken(user, config) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      email: user.email,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function createAuthMiddleware(config) {
  async function authenticate(req, res, next) {
    try {
      const authHeader = req.headers.authorization || "";
      if (!authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          message: "Authentication required. Missing Bearer token.",
        });
      }

      const token = authHeader.slice(7).trim();
      let payload;
      try {
        payload = jwt.verify(token, config.jwtSecret);
      } catch {
        return res.status(401).json({
          success: false,
          message: "Invalid or expired authentication token.",
        });
      }

      const user = await User.findById(payload.sub);
      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User account not found.",
        });
      }

      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: "Your account has been deactivated. Please contact support.",
        });
      }

      req.user = user;
      if (user.role === "patient") {
        req.patientProfile = await Patient.findOne({ user: user._id });
      } else if (user.role === "doctor") {
        req.doctorProfile = await Doctor.findOne({ user: user._id }).populate(
          "department"
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  }

  function roleRequired(...roles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }
      if (!roles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to perform this action.",
        });
      }
      return next();
    };
  }

  return {
    authenticate,
    roleRequired,
  };
}

module.exports = {
  signToken,
  createAuthMiddleware,
};
