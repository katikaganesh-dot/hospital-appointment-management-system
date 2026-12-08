const User = require("./User");
const Department = require("./Department");
const Patient = require("./Patient");
const Doctor = require("./Doctor");
const DoctorAvailability = require("./DoctorAvailability");
const Appointment = require("./Appointment");
const Prescription = require("./Prescription");
const MedicalRecord = require("./MedicalRecord");
const Payment = require("./Payment");

module.exports = {
  User,
  Department,
  // Alias preserved for compatibility
  Specialization: Department,
  Patient,
  Doctor,
  DoctorAvailability,
  Appointment,
  Prescription,
  MedicalRecord,
  Payment,
};
