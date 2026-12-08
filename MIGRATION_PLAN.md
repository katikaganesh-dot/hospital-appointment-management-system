# Database Analysis & MySQL-to-MongoDB Atlas Migration Plan

## 1. Existing Database Identification

Inspection of the repository identified [`schema.sql`](./schema.sql) defining the relational `hospital_management` schema (6 tables: `users`, `specializations`, `patients`, `doctors`, `doctor_availability`, `appointments`). No local `.db` or `.sqlite3` binary database file existed in the workspace, and `schema.sql` remains preserved untouched.

---

## 2. Target MongoDB Atlas Collections (Mongoose ODM)

All collections are configured via `MONGODB_URI` in `server/.env` (never hardcoded or exposed to `client/`):

| Collection | Mongoose Model | Purpose & References |
|---|---|---|
| `users` | `User` | Auth accounts (`patient`, `doctor`, `admin`), bcrypt `passwordHash` (`select: false`), `isActive` |
| `departments` | `Department` | Hospital departments (migrated from SQL `specializations`), `code`, `iconClass`, `headDoctor` ref `Doctor` |
| `patients` | `Patient` | 1:1 ref `User`, `dateOfBirth`, `gender`, `address`, `bloodGroup`, `emergencyContact`, virtual `age` |
| `doctors` | `Doctor` | 1:1 ref `User`, N:1 ref `Department`, `qualification`, `experienceYears`, `consultationFee`, Cloudinary `profilePhoto` |
| `doctor_availabilities` | `DoctorAvailability` | N:1 ref `Doctor`, unique `{ doctor, dayOfWeek }`, `startTime`, `endTime`, `slotDurationMinutes` |
| `appointments` | `Appointment` | Refs `Patient` & `Doctor`, `appointmentCode` (unique), partial unique index `uq_active_doctor_slot` preventing double-booking |
| `prescriptions` | `Prescription` | Refs `Appointment` (unique), `Patient`, `Doctor`; `prescriptionCode`, `diagnosis`, `medications[]`, `advice`, `followUpDate` |
| `medical_records` | `MedicalRecord` | Refs `Patient`, `Doctor`, optional `Appointment`; `recordCode`, `recordType`, `title`, `summary`, `vitals` |
| `payments` | `Payment` | Refs `Appointment` (unique), `Patient`, `Doctor`; `paymentCode`, `amount`, `paymentMethod`, `status`, `transactionRef`, `paidAt` |

---

## 3. Non-Destructive Data Migration Procedure

1. **Preserve Original Data:** `schema.sql` and any live SQL database (`SOURCE_DATABASE_URL`) are strictly read-only during migration and are never modified or deleted.
2. **Idempotent Migration (`server/scripts/migrateFromSql.js`):**
   - Connects to `SOURCE_DATABASE_URL` (MySQL / PostgreSQL / SQLite) and `MONGODB_URI` (MongoDB Atlas).
   - Migrates in dependency order: `users` -> `departments` (from `specializations`) -> `patients` -> `doctors` -> `doctor_availabilities` -> `appointments` -> auto-initialized `payments`.
   - Uses `findOneAndUpdate(..., { $setOnInsert: ... }, { upsert: true })` so re-running never duplicates records or overwrites newer MongoDB documents.
3. **Verification:** Prints source vs. target counts for every table/collection.
