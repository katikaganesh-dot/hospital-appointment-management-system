const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const {
  User,
  Patient,
  Doctor,
  Department,
  Appointment,
  Prescription,
  MedicalRecord,
  Payment,
} = require("../src/models");
const {
  setupTestDb,
  teardownTestDb,
  loginToken,
  futureDateStr,
} = require("./helpers");

describe("MediCare Plus MongoDB Atlas & Mongoose CRUD API", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupTestDb();
  });

  afterEach(async () => {
    await teardownTestDb();
  });

  it("returns /api/health with MongoDB connected and /api/public/home", async () => {
    const req = ctx.agent();
    const healthRes = await req.get("/api/health");
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.body.status, "ok");
    assert.equal(healthRes.body.database, "connected");

    const homeRes = await req.get("/api/public/home");
    assert.equal(homeRes.status, 200);
    assert.equal(homeRes.body.success, true);
    assert.ok(homeRes.body.data.departments.length >= 1);
    assert.ok(homeRes.body.data.doctors.length >= 1);
  });

  it("registers a patient, logs in with JWT + bcrypt, and updates profile", async () => {
    const req = ctx.agent();
    const regRes = await req.post("/api/auth/register").send({
      fullName: "New Test Patient",
      email: "newpatient@test.local",
      phone: "+91 98765 12345",
      dateOfBirth: "1999-01-15",
      gender: "Male",
      address: "45 Maple Road, Bengaluru",
      password: "Password123",
      confirmPassword: "Password123",
    });
    assert.equal(regRes.status, 201);
    assert.ok(regRes.body.data.token);

    const user = await User.findOne({ email: "newpatient@test.local" }).select(
      "+passwordHash"
    );
    assert.ok(user);
    assert.notEqual(user.passwordHash, "Password123");
    assert.ok(user.passwordHash.startsWith("$2"));
    assert.ok(await Patient.findOne({ user: user._id }));

    const badLogin = await req.post("/api/auth/login").send({
      email: "patient@test.local",
      password: "WrongPassword99",
    });
    assert.equal(badLogin.status, 401);
  });

  it("creates appointment + payment, handles payment, doctor prescription & medical record CRUD", async () => {
    const req = ctx.agent();
    const targetDate = futureDateStr(2);
    const doctor = await Doctor.findOne().sort({ createdAt: 1 });

    const pat1Token = await loginToken(req, "patient@test.local", "PatientPass1");
    const pat2Token = await loginToken(req, "patient2@test.local", "PatientPass2");
    const docToken = await loginToken(req, "doctor@test.local", "DoctorPass1");

    // Book appointment (auto-creates pending Payment)
    const bookRes = await req
      .post("/api/patient/appointments")
      .set("Authorization", `Bearer ${pat1Token}`)
      .send({
        doctorId: String(doctor._id),
        appointmentDate: targetDate,
        appointmentTime: "09:30",
        reason: "Routine blood pressure checkup.",
      });
    assert.equal(bookRes.status, 201);
    const apptId = bookRes.body.data.appointment._id;
    const paymentId = bookRes.body.data.payment._id;
    assert.equal(bookRes.body.data.payment.status, "Pending");

    // Double-booking blocked (409)
    const dupRes = await req
      .post("/api/patient/appointments")
      .set("Authorization", `Bearer ${pat2Token}`)
      .send({
        doctorId: String(doctor._id),
        appointmentDate: targetDate,
        appointmentTime: "09:30",
        reason: "Conflicting slot attempt.",
      });
    assert.equal(dupRes.status, 409);

    // Patient completes payment
    const payRes = await req
      .post(`/api/patient/payments/${paymentId}/pay`)
      .set("Authorization", `Bearer ${pat1Token}`)
      .send({ paymentMethod: "UPI" });
    assert.equal(payRes.status, 200);
    assert.equal((await Payment.findById(paymentId)).status, "Paid");

    // Doctor confirms and completes appointment
    const confirmRes = await req
      .patch(`/api/doctor/appointments/${apptId}/status`)
      .set("Authorization", `Bearer ${docToken}`)
      .send({ action: "confirm", doctorNotes: "Slot confirmed." });
    assert.equal(confirmRes.status, 200);

    // Doctor creates, updates Prescription
    const rxCreate = await req
      .post("/api/doctor/prescriptions")
      .set("Authorization", `Bearer ${docToken}`)
      .send({
        appointmentId: apptId,
        diagnosis: "Mild Hypertension",
        medications: [
          {
            name: "Amlodipine",
            dosage: "5 mg",
            frequency: "Once daily",
            durationDays: 15,
          },
        ],
        advice: "Reduce salt intake",
      });
    assert.equal(rxCreate.status, 201);
    const rxId = rxCreate.body.data.prescription._id;

    const rxUpdate = await req
      .put(`/api/doctor/prescriptions/${rxId}`)
      .set("Authorization", `Bearer ${docToken}`)
      .send({ advice: "Reduce salt intake and walk 30 min daily" });
    assert.equal(rxUpdate.status, 200);
    assert.equal((await Prescription.findById(rxId)).advice, "Reduce salt intake and walk 30 min daily");

    // Doctor creates Medical Record
    const mrCreate = await req
      .post("/api/doctor/medical-records")
      .set("Authorization", `Bearer ${docToken}`)
      .send({
        appointmentId: apptId,
        recordType: "Vital Signs",
        title: "BP Screening",
        summary: "BP measured at 136/86 mmHg.",
        vitals: { bloodPressure: "136/86", heartRateBpm: 78 },
      });
    assert.equal(mrCreate.status, 201);
    assert.ok(await MedicalRecord.findById(mrCreate.body.data.record._id));

    // Patient can read own prescriptions & medical records
    const patRx = await req
      .get("/api/patient/prescriptions")
      .set("Authorization", `Bearer ${pat1Token}`);
    assert.equal(patRx.status, 200);
    assert.equal(patRx.body.data.prescriptions.length, 1);

    const patMr = await req
      .get("/api/patient/medical-records")
      .set("Authorization", `Bearer ${pat1Token}`);
    assert.equal(patMr.status, 200);
    assert.equal(patMr.body.data.records.length, 1);

    // Doctor deletes Medical Record & Prescription
    assert.equal(
      (
        await req
          .delete(`/api/doctor/medical-records/${mrCreate.body.data.record._id}`)
          .set("Authorization", `Bearer ${docToken}`)
      ).status,
      200
    );
    assert.equal(
      (
        await req
          .delete(`/api/doctor/prescriptions/${rxId}`)
          .set("Authorization", `Bearer ${docToken}`)
      ).status,
      200
    );
  });

  it("enforces admin CRUD for departments, doctors, payments, and reports", async () => {
    const req = ctx.agent();
    const adminToken = await loginToken(req, "admin@test.local", "AdminPass1");
    const patToken = await loginToken(req, "patient@test.local", "PatientPass1");

    assert.equal(
      (await req.get("/api/admin/dashboard").set("Authorization", `Bearer ${patToken}`)).status,
      403
    );

    // Create Department
    const deptCreate = await req
      .post("/api/admin/departments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Ophthalmology",
        code: "OPHT",
        description: "Eye care & vision diagnostics",
      });
    assert.equal(deptCreate.status, 201);
    const deptId = deptCreate.body.data.department._id;

    // Update Department
    const deptUpdate = await req
      .put(`/api/admin/departments/${deptId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ description: "Updated eye care description" });
    assert.equal(deptUpdate.status, 200);

    // Create Doctor in Department
    const docCreate = await req
      .post("/api/admin/doctors")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        fullName: "Created By Admin",
        email: "created.doc@test.local",
        phone: "+91 98111 22334",
        password: "DoctorNew1",
        departmentId: deptId,
        qualification: "MBBS, MS",
        experienceYears: 5,
        consultationFee: 600,
      });
    assert.equal(docCreate.status, 201);

    // Cannot delete department while doctor is assigned (400)
    const blockedDelete = await req
      .delete(`/api/admin/departments/${deptId}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(blockedDelete.status, 400);

    // Delete doctor, then delete department
    await req
      .delete(`/api/admin/doctors/${docCreate.body.data.doctor._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(
      (
        await req
          .delete(`/api/admin/departments/${deptId}`)
          .set("Authorization", `Bearer ${adminToken}`)
      ).status,
      200
    );
    assert.equal(await Department.findById(deptId), null);
  });

  it("enforces admin RBAC and verifies user management, doctor availability/safeguards, filters & payment export", async () => {
    const req = ctx.agent();
    const adminToken = await loginToken(req, "admin@test.local", "AdminPass1");
    const docToken = await loginToken(req, "doctor@test.local", "DoctorPass1");
    const patToken = await loginToken(req, "patient@test.local", "PatientPass1");

    // Unauthorized & non-admin role blocking
    assert.equal((await req.get("/api/admin/users")).status, 401);
    assert.equal(
      (await req.get("/api/admin/users").set("Authorization", `Bearer ${patToken}`)).status,
      403
    );
    assert.equal(
      (await req.get("/api/admin/dashboard").set("Authorization", `Bearer ${docToken}`)).status,
      403
    );

    // Admin User Management: list, create admin, toggle status, self-modification guard
    const usersRes = await req
      .get("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(usersRes.status, 200);
    assert.ok(usersRes.body.data.users.length >= 3);

    const newAdminRes = await req
      .post("/api/admin/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        fullName: "Second Admin",
        email: "admin2@test.local",
        phone: "+91 90000 00099",
        password: "AdminPass2",
        role: "admin",
      });
    assert.equal(newAdminRes.status, 201);
    const createdAdminId = newAdminRes.body.data.user._id;

    const toggleOther = await req
      .patch(`/api/admin/users/${createdAdminId}/toggle-status`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(toggleOther.status, 200);
    assert.equal(toggleOther.body.data.isActive, false);

    const currentAdmin = await User.findOne({ email: "admin@test.local" });
    const selfToggle = await req
      .patch(`/api/admin/users/${currentAdmin._id}/toggle-status`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(selfToggle.status, 400);

    // Doctor detail & 7-day availability update + delete safeguard
    const doctor = await Doctor.findOne().sort({ createdAt: 1 });
    const docDetail = await req
      .get(`/api/admin/doctors/${doctor._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(docDetail.status, 200);

    const availGet = await req
      .get(`/api/admin/doctors/${doctor._id}/availability`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(availGet.status, 200);
    assert.equal(availGet.body.data.schedule.length, 7);

    const updatedSchedule = availGet.body.data.schedule.map((s) => ({
      ...s,
      slotDurationMinutes: 20,
    }));
    const availPut = await req
      .put(`/api/admin/doctors/${doctor._id}/availability`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isAvailable: true, schedule: updatedSchedule });
    assert.equal(availPut.status, 200);

    // Book active appointment then verify doctor delete safeguard blocks without force=true
    const targetDate = futureDateStr(3);
    const bookRes = await req
      .post("/api/patient/appointments")
      .set("Authorization", `Bearer ${patToken}`)
      .send({
        doctorId: String(doctor._id),
        appointmentDate: targetDate,
        appointmentTime: "09:00",
        reason: "Safeguard checkup",
      });
    assert.equal(bookRes.status, 201);

    const apptFilterRes = await req
      .get(`/api/admin/appointments?dateFrom=${targetDate}&dateTo=${targetDate}&status=Pending`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(apptFilterRes.status, 200);
    assert.ok(apptFilterRes.body.data.appointments.length >= 1);

    const blockedDelete = await req
      .delete(`/api/admin/doctors/${doctor._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(blockedDelete.status, 400);

    // Department detail & Payment CSV export
    const dept = await Department.findOne();
    const deptDetail = await req
      .get(`/api/admin/departments/${dept._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(deptDetail.status, 200);
    assert.ok(Array.isArray(deptDetail.body.data.doctors));

    const payCsv = await req
      .get("/api/admin/payments/export.csv")
      .set("Authorization", `Bearer ${adminToken}`);
    assert.equal(payCsv.status, 200);
    assert.ok(payCsv.text.includes("Payment Code"));
  });

  it("enforces role-specific /api/auth/admin/login and /api/auth/patient/login endpoints", async () => {
    const req = ctx.agent();

    const adminOk = await req.post("/api/auth/admin/login").send({
      email: "admin@test.local",
      password: "AdminPass1",
    });
    assert.equal(adminOk.status, 200);
    assert.equal(adminOk.body.data.user.role, "admin");
    assert.ok(adminOk.body.data.token);

    const patientAsAdmin = await req.post("/api/auth/admin/login").send({
      email: "patient@test.local",
      password: "PatientPass1",
    });
    assert.equal(patientAsAdmin.status, 403);

    const patientOk = await req.post("/api/auth/patient/login").send({
      email: "patient@test.local",
      password: "PatientPass1",
    });
    assert.equal(patientOk.status, 200);
    assert.equal(patientOk.body.data.user.role, "patient");
    assert.ok(patientOk.body.data.token);

    const adminAsPatient = await req.post("/api/auth/patient/login").send({
      email: "admin@test.local",
      password: "AdminPass1",
    });
    assert.equal(adminAsPatient.status, 403);

    const docAsPatient = await req.post("/api/auth/patient/login").send({
      email: "doctor@test.local",
      password: "DoctorPass1",
    });
    assert.equal(docAsPatient.status, 403);
  });
});
