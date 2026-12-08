const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

function isValidEmail(email) {
  return Boolean(email && EMAIL_REGEX.test(String(email).trim()));
}

function isValidPhone(phone) {
  return Boolean(phone && PHONE_REGEX.test(String(phone).trim()));
}

function validatePasswordStrength(password) {
  if (!password || String(password).length < 8) {
    return { valid: false, message: "Password must be at least 8 characters long." };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return {
      valid: false,
      message: "Password must include at least one letter and one number.",
    };
  }
  return { valid: true, message: "" };
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = {
  EMAIL_REGEX,
  PHONE_REGEX,
  isValidEmail,
  isValidPhone,
  validatePasswordStrength,
  escapeRegex,
};
