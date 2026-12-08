/**
 * Non-destructive SQL (MySQL / PostgreSQL / SQLite) -> MongoDB Atlas migration script.
 * Reads existing records from SOURCE_DATABASE_URL without modifying or deleting the source DB,
 * and upserts them idempotently into MongoDB Atlas (MONGODB_URI) preserving all relationships.
 */
const { getConfig } = require("../src/config");
const { connectDatabase, disconnectDatabase } = require("../src/config/db");
const {
  User,
  Department,
  Patient,
  Doctor,
  DoctorAvailability,
  Appointment,
  Payment,
} = require("../src/models");
const { generatePrefixedCode } = require("../src/utils/slots");

function formatDateOnly(val) {
  if (!val) return "";
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return String(val).slice(0, 10);
}

function formatTimeHHMM(val) {
  if (!val) return "09:00";
  return String(val).slice(0, 5);
}

async function querySourceDatabase(sourceUrl) {
  if (sourceUrl.startsWith("mysql://") || sourceUrl.startsWith("mysql+pymysql://")) {
    const mysql = require("mysql2/promise");
    const cleanUrl = sourceUrl.replace("mysql+pymysql://", "mysql://");
    const conn = await mysql.createConnection(cleanUrl);
    return {
      select: async (sql) => {
        const [rows] = await conn.query(sql);
        return rows;
      },
      close: () => conn.end(),
    };
  }

  if (
    sourceUrl.startsWith("postgresql://") ||
    sourceUrl.startsWith("postgres://") ||
    sourceUrl.startsWith("postgresql+psycopg://")
  ) {
    const { Client } = require("pg");
    const cleanUrl = sourceUrl
      .replace("postgresql+psycopg://", "postgresql://")
      .replace("postgres://", "postgresql://");
    const client = new Client({ connectionString: cleanUrl });
    await client.connect();
    return {
      select: async (sql) => {
        const res = await client.query(sql);
        return res.rows;
      },
      close: () => client.end(),
    };
  }

  if (sourceUrl.startsWith("sqlite:")) {
    let sqlite3;
    try {
      sqlite3 = require("sqlite3");
    } catch {
      throw new Error(
        "The optional 'sqlite3' package is not installed. Run 'npm install --no-save sqlite3' inside server/ before migrating from SQLite."
      );
    }
    const filePath = sourceUrl.replace(/^sqlite:\/+/, "");
    const db = new sqlite3.Database(filePath, sqlite3.OPEN_READONLY);
    return {
      select: (sql) =>
        new Promise((resolve, reject) => {
          db.all(sql, (err, rows) => (err ? reject(err) : resolve(rows)));
        }),
      close: () =>
        new Promise((resolve, reject) =>
          db.close((err) => (err ? reject(err) : resolve()))
        ),
    };
  }

  throw new Error(
    "Unsupported SOURCE_DATABASE_URL. Use mysql://, postgresql://, or sqlite:///"
  );
}

async function migrate() {
  const config = getConfig();
  const sourceUrl = process.env.SOURCE_DATABASE_URL;
  if (!sourceUrl) {
    console.error(
      "SOURCE_DATABASE_URL is required (e.g., mysql://root:pass@localhost:3306/hospital_management or sqlite:///hospital.db)."
    );
    process.exit(1);
  }

  await connectDatabase(config.mongodbUri);
  const source = await querySourceDatabase(sourceUrl);

  try {
    const sqlUsers = await source.select("SELECT * FROM users ORDER BY id ASC");
    const sqlSpecs = await source.select(
      "SELECT * FROM specializations ORDER BY id ASC"
    );
    const sqlPatients = await source.select(
      "SELECT * FROM patients ORDER BY id ASC"
    );
    const sqlDoctors = await source.select(
      "SELECT * FROM doctors ORDER BY id ASC"
    );
    const sqlAvailabilities = await source.select(
      "SELECT * FROM doctor_availability ORDER BY id ASC"
    );
    const sqlAppointments = await source.select(
      "SELECT * FROM appointments ORDER BY id ASC"
    );

    const userIdMap = new Map();
    for (const row of sqlUsers) {
      const email = String(row.email).toLowerCase().trim();
      const doc = await User.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            fullName: row.full_name,
            email,
            phone: row.phone,
            passwordHash: row.password_hash,
            role: row.role,
            isActive: Boolean(row.is_active),
            legacyId: row.id,
          },
        },
        { upsert: true, new: true }
      );
      userIdMap.set(row.id, doc._id);
    }

    const deptIdMap = new Map();
    for (const row of sqlSpecs) {
      const name = String(row.name).trim();
      const doc = await Department.findOneAndUpdate(
        { name },
        {
          $setOnInsert: {
            name,
            code: name.slice(0, 4).toUpperCase(),
            description: row.description || "",
            iconClass: row.icon_class || "bi-heart-pulse",
            isActive: Boolean(row.is_active),
            legacyId: row.id,
          },
        },
        { upsert: true, new: true }
      );
      deptIdMap.set(row.id, doc._id);
    }

    const patientIdMap = new Map();
    for (const row of sqlPatients) {
      const mongoUserId = userIdMap.get(row.user_id);
      if (!mongoUserId) continue;
      const doc = await Patient.findOneAndUpdate(
        { user: mongoUserId },
        {
          $setOnInsert: {
            user: mongoUserId,
            dateOfBirth: formatDateOnly(row.date_of_birth),
            gender: row.gender,
            address: row.address,
            bloodGroup: row.blood_group || null,
            emergencyContact: row.emergency_contact || null,
            legacyId: row.id,
          },
        },
        { upsert: true, new: true }
      );
      patientIdMap.set(row.id, doc._id);
    }

    const doctorIdMap = new Map();
    const doctorFeeMap = new Map();
    for (const row of sqlDoctors) {
      const mongoUserId = userIdMap.get(row.user_id);
      const mongoDeptId = deptIdMap.get(row.specialization_id);
      if (!mongoUserId || !mongoDeptId) continue;

      const photo =
        !row.profile_photo || row.profile_photo === "default-doctor.svg"
          ? "/images/default-doctor.svg"
          : `/uploads/doctors/${row.profile_photo}`;

      const fee = Number(row.consultation_fee || 500);
      const doc = await Doctor.findOneAndUpdate(
        { user: mongoUserId },
        {
          $setOnInsert: {
            user: mongoUserId,
            department: mongoDeptId,
            qualification: row.qualification,
            experienceYears: Number(row.experience_years || 0),
            consultationFee: fee,
            profilePhoto: photo,
            bio: row.bio || "",
            isAvailable: Boolean(row.is_available),
            legacyId: row.id,
          },
        },
        { upsert: true, new: true }
      );
      doctorIdMap.set(row.id, doc._id);
      doctorFeeMap.set(String(doc._id), fee);
    }

    let availMigrated = 0;
    for (const row of sqlAvailabilities) {
      const mongoDoctorId = doctorIdMap.get(row.doctor_id);
      if (!mongoDoctorId) continue;
      await DoctorAvailability.findOneAndUpdate(
        { doctor: mongoDoctorId, dayOfWeek: Number(row.day_of_week) },
        {
          $setOnInsert: {
            doctor: mongoDoctorId,
            dayOfWeek: Number(row.day_of_week),
            startTime: formatTimeHHMM(row.start_time),
            endTime: formatTimeHHMM(row.end_time),
            slotDurationMinutes: Number(row.slot_duration_minutes || 30),
            isActive: Boolean(row.is_active),
          },
        },
        { upsert: true, new: true }
      );
      availMigrated += 1;
    }

    let apptsMigrated = 0;
    let paymentsCreated = 0;
    for (const row of sqlAppointments) {
      const mongoPatientId = patientIdMap.get(row.patient_id);
      const mongoDoctorId = doctorIdMap.get(row.doctor_id);
      if (!mongoPatientId || !mongoDoctorId) continue;

      const apptDoc = await Appointment.findOneAndUpdate(
        { appointmentCode: String(row.appointment_code).trim() },
        {
          $setOnInsert: {
            appointmentCode: String(row.appointment_code).trim(),
            patient: mongoPatientId,
            doctor: mongoDoctorId,
            appointmentDate: formatDateOnly(row.appointment_date),
            appointmentTime: formatTimeHHMM(row.appointment_time),
            reason: row.reason,
            doctorNotes: row.doctor_notes || "",
            status: row.status,
            bookingDate: row.booking_date ? new Date(row.booking_date) : new Date(),
            legacyId: row.id,
          },
        },
        { upsert: true, new: true }
      );
      apptsMigrated += 1;

      const existingPay = await Payment.findOne({ appointment: apptDoc._id });
      if (!existingPay) {
        const payStatus =
          row.status === "Completed"
            ? "Paid"
            : row.status === "Cancelled" || row.status === "Rejected"
            ? "Failed"
            : "Pending";
        await Payment.create({
          paymentCode: generatePrefixedCode("PAY"),
          appointment: apptDoc._id,
          patient: mongoPatientId,
          doctor: mongoDoctorId,
          amount: doctorFeeMap.get(String(mongoDoctorId)) || 500,
          paymentMethod: "Cash",
          status: payStatus,
          paidAt: payStatus === "Paid" ? new Date() : null,
          notes: "Migrated from SQL appointment record.",
        });
        paymentsCreated += 1;
      }
    }

    console.log("Migration complete (original SQL database preserved untouched):");
    console.log(`- Users: ${sqlUsers.length} SQL -> ${userIdMap.size} mapped`);
    console.log(
      `- Departments (from specializations): ${sqlSpecs.length} SQL -> ${deptIdMap.size} mapped`
    );
    console.log(
      `- Patients: ${sqlPatients.length} SQL -> ${patientIdMap.size} mapped`
    );
    console.log(
      `- Doctors: ${sqlDoctors.length} SQL -> ${doctorIdMap.size} mapped`
    );
    console.log(
      `- Doctor Availabilities: ${sqlAvailabilities.length} SQL -> ${availMigrated} processed`
    );
    console.log(
      `- Appointments: ${sqlAppointments.length} SQL -> ${apptsMigrated} processed`
    );
    console.log(`- Payments initialized: ${paymentsCreated}`);
  } finally {
    await source.close();
    await disconnectDatabase();
  }
}

migrate().catch((err) => {
  console.error("SQL-to-MongoDB migration failed:", err);
  process.exit(1);
});
