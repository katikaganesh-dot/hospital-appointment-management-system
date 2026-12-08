const request = require("supertest");
const { createApp } = require("../src/app");
const { connectDatabase, disconnectDatabase } = require("../src/config/db");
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
} = require("../src/models");
const { toLocalIsoDate } = require("../src/utils/slots");

async function setupTestDb() {
  const { app, config } = createApp("testing");
  await connectDatabase(config.mongodbUri);
  await Promise.all([
    Payment.deleteMany({}),
    MedicalRecord.deleteMany({}),
    Prescription.deleteMany({}),
    Appointment.deleteMany({}),
    DoctorAvailability.deleteMany({}),
    Doctor.deleteMany({}),
    Patient.deleteMany({}),
    Department.deleteMany({}),
    User.deleteMany({}),
  ]);
  await seedFixtures();
  return { app, agent: () => request(app) };
}

async function teardownTestDb() {
  await disconnectDatabase();
}

async function seedFixtures() {
  const dept = await Department.create({
    name: "Cardiology",
    code: "CARD",
    description: "Heart and vascular care",
    iconClass: "bi-heart-pulse",
    isActive: true,
  });

  const adminUser = new User({
    fullName: "Test Admin",
    email: "admin@test.local",
    phone: "+91 90000 00001",
    role: "admin",
    isActive: true,
    passwordHash: "pending",
  });
  await adminUser.setPassword("AdminPass1");
  await adminUser.save();

  const docUser = new User({
    fullName: "Test Doctor",
    email: "doctor@test.local",
    phone: "+91 90000 00002",
    role: "doctor",
    isActive: true,
    passwordHash: "pending",
  });
  await docUser.setPassword("DoctorPass1");
  await docUser.save();

  const doctor = await Doctor.create({
    user: docUser._id,
    department: dept._id,
    qualification: "MBBS, MD",
    experienceYears: 10,
    consultationFee: 750,
    isAvailable: true,
  });

  const avails = [];
  for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek += 1) {
    avails.push({
      doctor: doctor._id,
      dayOfWeek,
      startTime: "09:00",
      endTime: "13:00",
      slotDurationMinutes: 30,
      isActive: true,
    });
  }
  await DoctorAvailability.insertMany(avails);

  const doc2User = new User({
    fullName: "Second Doctor",
    email: "doctor2@test.local",
    phone: "+91 90000 00005",
    role: "doctor",
    isActive: true,
    passwordHash: "pending",
  });
  await doc2User.setPassword("DoctorPass2");
  await doc2User.save();

  await Doctor.create({
    user: doc2User._id,
    department: dept._id,
    qualification: "MBBS, DM",
    experienceYears: 6,
    consultationFee: 600,
    isAvailable: true,
  });

  const pat1User = new User({
    fullName: "Alice Patient",
    email: "patient@test.local",
    phone: "+91 90000 00003",
    role: "patient",
    isActive: true,
    passwordHash: "pending",
  });
  await pat1User.setPassword("PatientPass1");
  await pat1User.save();

  await Patient.create({
    user: pat1User._id,
    dateOfBirth: "1996-04-10",
    gender: "Female",
    address: "101 Test Street, Bengaluru",
  });

  const pat2User = new User({
    fullName: "Bob Patient",
    email: "patient2@test.local",
    phone: "+91 90000 00004",
    role: "patient",
    isActive: true,
    passwordHash: "pending",
  });
  await pat2User.setPassword("PatientPass2");
  await pat2User.save();

  await Patient.create({
    user: pat2User._id,
    dateOfBirth: "1992-08-20",
    gender: "Male",
    address: "202 Test Street, Bengaluru",
  });
}

async function loginToken(req, email, password) {
  const res = await req.post("/api/auth/login").send({ email, password });
  return res.body.data.token;
}

function futureDateStr(daysAhead = 2) {
  const now = new Date();
  return toLocalIsoDate(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysAhead)
  );
}

module.exports = {
  setupTestDb,
  teardownTestDb,
  loginToken,
  futureDateStr,
};
