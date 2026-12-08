const { getConfig } = require("../src/config");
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
const {
  generatePrefixedCode,
  generateAppointmentCode,
  toLocalIsoDate,
} = require("../src/utils/slots");

const SAMPLE_DEPARTMENTS = [
  {
    name: "Cardiology",
    code: "CARD",
    description:
      "Comprehensive heart care, ECG evaluation, hypertension, and cardiac rehabilitation.",
    iconClass: "bi-heart-pulse",
  },
  {
    name: "Neurology",
    code: "NEUR",
    description:
      "Diagnosis and management of brain, spine, migraine, and nervous system disorders.",
    iconClass: "bi-activity",
  },
  {
    name: "Orthopedics",
    code: "ORTH",
    description:
      "Joint replacement, fracture management, sports medicine, and spine care.",
    iconClass: "bi-bandaid",
  },
  {
    name: "Pediatrics",
    code: "PEDI",
    description:
      "Preventive wellness, immunizations, and specialized medical care for children.",
    iconClass: "bi-emoji-smile",
  },
  {
    name: "Dermatology",
    code: "DERM",
    description:
      "Clinical skin, hair, and nail treatments along with allergy evaluations.",
    iconClass: "bi-sun",
  },
  {
    name: "General Medicine",
    code: "GENM",
    description:
      "Primary healthcare, fever & infection care, diabetes, and preventive checkups.",
    iconClass: "bi-clipboard2-pulse",
  },
];

async function createAdminAccount({
  email,
  password,
  fullName,
  phone = "+91 80000 00001",
}) {
  const cleanEmail = String(email).toLowerCase().trim();
  const existing = await User.findOne({ email: cleanEmail });
  if (existing) {
    return { user: existing, created: false };
  }
  const user = new User({
    fullName: String(fullName).trim(),
    email: cleanEmail,
    phone,
    role: "admin",
    isActive: true,
    passwordHash: "pending",
  });
  await user.setPassword(password);
  await user.save();
  return { user, created: true };
}

async function seedMongoDatabase() {
  const adminEmail =
    process.env.ADMIN_EMAIL || "admin@medicarehospital.local";
  const adminPassword = process.env.ADMIN_PASSWORD || "AdminDemo@123";
  const adminName = process.env.ADMIN_NAME || "System Administrator";
  await createAdminAccount({
    email: adminEmail,
    password: adminPassword,
    fullName: adminName,
  });

  const deptMap = {};
  for (const item of SAMPLE_DEPARTMENTS) {
    let dept = await Department.findOne({ name: item.name });
    if (!dept) {
      dept = await Department.create({ ...item, isActive: true });
    }
    deptMap[item.name] = dept;
  }

  const sampleDoctors = [
    {
      fullName: "Ananya Sharma",
      email: "dr.ananya@medicarehospital.local",
      phone: "+91 98450 11001",
      department: "Cardiology",
      qualification: "MBBS, MD (Internal Medicine), DM (Cardiology)",
      experienceYears: 12,
      consultationFee: 900,
      bio: "Cardiologist specializing in preventive cardiology and non-invasive heart diagnostics.",
      days: [0, 1, 2, 3, 4],
      startTime: "09:00",
      endTime: "13:00",
    },
    {
      fullName: "Vikram Rao",
      email: "dr.vikram@medicarehospital.local",
      phone: "+91 98450 11002",
      department: "Neurology",
      qualification: "MBBS, DM (Neurology)",
      experienceYears: 10,
      consultationFee: 850,
      bio: "Neurologist focused on headache clinics, stroke prevention, and neuromuscular care.",
      days: [0, 1, 3, 4, 5],
      startTime: "10:00",
      endTime: "14:00",
    },
    {
      fullName: "Meera Nair",
      email: "dr.meera@medicarehospital.local",
      phone: "+91 98450 11003",
      department: "Pediatrics",
      qualification: "MBBS, MD (Pediatrics)",
      experienceYears: 8,
      consultationFee: 650,
      bio: "Pediatrician dedicated to child nutrition, immunization, and developmental wellness.",
      days: [0, 1, 2, 3, 4, 5],
      startTime: "09:30",
      endTime: "13:30",
    },
    {
      fullName: "Rohan Kulkarni",
      email: "dr.rohan@medicarehospital.local",
      phone: "+91 98450 11004",
      department: "Orthopedics",
      qualification: "MBBS, MS (Orthopedics)",
      experienceYears: 14,
      consultationFee: 800,
      bio: "Orthopedic surgeon experienced in sports injuries and minimally invasive joint care.",
      days: [1, 2, 4, 5],
      startTime: "14:00",
      endTime: "18:00",
    },
    {
      fullName: "Priya Deshmukh",
      email: "dr.priya@medicarehospital.local",
      phone: "+91 98450 11005",
      department: "Dermatology",
      qualification: "MBBS, MD (Dermatology)",
      experienceYears: 7,
      consultationFee: 700,
      bio: "Dermatologist offering evidence-based clinical skincare and allergy management.",
      days: [0, 2, 3, 5],
      startTime: "11:00",
      endTime: "16:00",
    },
    {
      fullName: "Arjun Verma",
      email: "dr.arjun@medicarehospital.local",
      phone: "+91 98450 11006",
      department: "General Medicine",
      qualification: "MBBS, MD (General Medicine)",
      experienceYears: 9,
      consultationFee: 500,
      bio: "General physician for primary consultations, chronic diabetes management, and routine checkups.",
      days: [0, 1, 2, 3, 4, 5],
      startTime: "09:00",
      endTime: "17:00",
    },
  ];

  const createdDoctors = [];
  for (const d of sampleDoctors) {
    let user = await User.findOne({ email: d.email });
    let doctor;
    if (!user) {
      user = new User({
        fullName: d.fullName,
        email: d.email,
        phone: d.phone,
        role: "doctor",
        isActive: true,
        passwordHash: "pending",
      });
      await user.setPassword("DoctorDemo@123");
      await user.save();

      doctor = await Doctor.create({
        user: user._id,
        department: deptMap[d.department]._id,
        qualification: d.qualification,
        experienceYears: d.experienceYears,
        consultationFee: d.consultationFee,
        bio: d.bio,
        profilePhoto: "/images/default-doctor.svg",
        isAvailable: true,
      });

      for (const dayOfWeek of d.days) {
        await DoctorAvailability.create({
          doctor: doctor._id,
          dayOfWeek,
          startTime: d.startTime,
          endTime: d.endTime,
          slotDurationMinutes: 30,
          isActive: true,
        });
      }
    } else {
      doctor = await Doctor.findOne({ user: user._id });
    }
    createdDoctors.push(doctor);
  }

  const samplePatients = [
    {
      fullName: "Aarav Patel",
      email: "aarav.patient@example.local",
      phone: "+91 99001 22001",
      dateOfBirth: "1998-05-14",
      gender: "Male",
      address: "42 Residency Layout, Indiranagar, Bengaluru",
      bloodGroup: "O+",
    },
    {
      fullName: "Sneha Iyer",
      email: "sneha.patient@example.local",
      phone: "+91 99001 22002",
      dateOfBirth: "1995-11-22",
      gender: "Female",
      address: "18 Lakeview Apartments, Koramangala, Bengaluru",
      bloodGroup: "A+",
    },
    {
      fullName: "Karthik Menon",
      email: "karthik.patient@example.local",
      phone: "+91 99001 22003",
      dateOfBirth: "1989-02-09",
      gender: "Male",
      address: "77 Park Avenue, Jayanagar, Bengaluru",
      bloodGroup: "B+",
    },
  ];

  const createdPatients = [];
  for (const p of samplePatients) {
    let user = await User.findOne({ email: p.email });
    let patient;
    if (!user) {
      user = new User({
        fullName: p.fullName,
        email: p.email,
        phone: p.phone,
        role: "patient",
        isActive: true,
        passwordHash: "pending",
      });
      await user.setPassword("PatientDemo@123");
      await user.save();

      patient = await Patient.create({
        user: user._id,
        dateOfBirth: p.dateOfBirth,
        gender: p.gender,
        address: p.address,
        bloodGroup: p.bloodGroup,
      });
    } else {
      patient = await Patient.findOne({ user: user._id });
    }
    createdPatients.push(patient);
  }

  const existingAppts = await Appointment.countDocuments();
  if (
    existingAppts === 0 &&
    createdDoctors.length >= 6 &&
    createdPatients.length >= 3
  ) {
    const today = new Date();
    function nextMatchingDate(startOffset, allowedDays) {
      const d = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + startOffset
      );
      while (!allowedDays.includes((d.getDay() + 6) % 7)) {
        d.setDate(d.getDate() + 1);
      }
      return toLocalIsoDate(d);
    }
    const pastDate = toLocalIsoDate(
      new Date(today.getFullYear(), today.getMonth(), today.getDate() - 3)
    );

    const appts = await Appointment.insertMany([
      {
        appointmentCode: generateAppointmentCode(),
        patient: createdPatients[0]._id,
        doctor: createdDoctors[0]._id,
        appointmentDate: nextMatchingDate(1, [0, 1, 2, 3, 4]),
        appointmentTime: "09:30",
        reason: "Routine annual cardiac checkup and ECG review.",
        status: Appointment.STATUS_CONFIRMED,
      },
      {
        appointmentCode: generateAppointmentCode(),
        patient: createdPatients[1]._id,
        doctor: createdDoctors[2]._id,
        appointmentDate: nextMatchingDate(2, [0, 1, 2, 3, 4, 5]),
        appointmentTime: "10:00",
        reason: "Pediatric seasonal allergy consultation.",
        status: Appointment.STATUS_PENDING,
      },
      {
        appointmentCode: generateAppointmentCode(),
        patient: createdPatients[2]._id,
        doctor: createdDoctors[5]._id,
        appointmentDate: pastDate,
        appointmentTime: "11:00",
        reason: "Follow-up for blood pressure and fasting sugar test.",
        doctorNotes:
          "Vitals stable. Continue current diet plan and light walking.",
        status: Appointment.STATUS_COMPLETED,
      },
      {
        appointmentCode: generateAppointmentCode(),
        patient: createdPatients[0]._id,
        doctor: createdDoctors[1]._id,
        appointmentDate: nextMatchingDate(3, [0, 1, 3, 4, 5]),
        appointmentTime: "10:30",
        reason: "Recurring migraine evaluation.",
        status: Appointment.STATUS_PENDING,
      },
    ]);

    // Seed Payments, Prescription, and Medical Record linked to completed/confirmed appointments
    await Payment.insertMany([
      {
        paymentCode: generatePrefixedCode("PAY"),
        appointment: appts[0]._id,
        patient: createdPatients[0]._id,
        doctor: createdDoctors[0]._id,
        amount: createdDoctors[0].consultationFee,
        paymentMethod: "UPI",
        status: "Paid",
        transactionRef: generatePrefixedCode("TXN"),
        paidAt: new Date(),
      },
      {
        paymentCode: generatePrefixedCode("PAY"),
        appointment: appts[1]._id,
        patient: createdPatients[1]._id,
        doctor: createdDoctors[2]._id,
        amount: createdDoctors[2].consultationFee,
        paymentMethod: "UPI",
        status: "Pending",
      },
      {
        paymentCode: generatePrefixedCode("PAY"),
        appointment: appts[2]._id,
        patient: createdPatients[2]._id,
        doctor: createdDoctors[5]._id,
        amount: createdDoctors[5].consultationFee,
        paymentMethod: "Card",
        status: "Paid",
        transactionRef: generatePrefixedCode("TXN"),
        paidAt: new Date(),
      },
      {
        paymentCode: generatePrefixedCode("PAY"),
        appointment: appts[3]._id,
        patient: createdPatients[0]._id,
        doctor: createdDoctors[1]._id,
        amount: createdDoctors[1].consultationFee,
        paymentMethod: "UPI",
        status: "Pending",
      },
    ]);

    await Prescription.create({
      prescriptionCode: generatePrefixedCode("RX"),
      appointment: appts[2]._id,
      patient: createdPatients[2]._id,
      doctor: createdDoctors[5]._id,
      diagnosis: "Borderline hypertension & fasting glucose monitoring",
      medications: [
        {
          name: "Metformin SR",
          dosage: "500 mg",
          frequency: "Once daily after dinner",
          durationDays: 30,
          instructions: "Monitor fasting blood sugar weekly.",
        },
      ],
      advice: "Low-sodium diet and 30 minutes daily brisk walking.",
      followUpDate: nextMatchingDate(14, [0, 1, 2, 3, 4, 5]),
    });

    await MedicalRecord.create({
      recordCode: generatePrefixedCode("MR"),
      patient: createdPatients[2]._id,
      doctor: createdDoctors[5]._id,
      appointment: appts[2]._id,
      recordType: "Vital Signs",
      title: "Outpatient Follow-Up Vitals & Glucose Check",
      summary:
        "Patient asymptomatic. Vitals within stable limits; lifestyle management continued.",
      vitals: {
        bloodPressure: "124/80 mmHg",
        heartRateBpm: 74,
        temperatureC: 36.7,
        weightKg: 72,
      },
    });
  }
}

if (require.main === module) {
  const config = getConfig();
  connectDatabase(config.mongodbUri)
    .then(() => seedMongoDatabase())
    .then(() => {
      console.log("MongoDB Atlas seeded successfully.");
      return disconnectDatabase();
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}

module.exports = {
  SAMPLE_DEPARTMENTS,
  createAdminAccount,
  seedMongoDatabase,
};
