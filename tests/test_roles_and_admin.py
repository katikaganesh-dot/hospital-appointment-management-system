from datetime import date, time, timedelta
from extensions import db
from models import Appointment, Doctor, DoctorAvailability, Patient, Specialization, User
from tests.conftest import future_date_str, login_as


def test_role_based_access_control(client):
    # Unauthenticated access redirects to login
    assert client.get("/patient/dashboard").status_code == 302
    assert client.get("/doctor/dashboard").status_code == 302
    assert client.get("/admin/dashboard").status_code == 302

    # Patient blocked from doctor & admin dashboards
    login_as(client, "patient@test.local", "PatientPass1")
    assert client.get("/doctor/dashboard").status_code == 403
    assert client.get("/admin/dashboard").status_code == 403
    client.get("/logout")

    # Doctor blocked from patient & admin dashboards
    login_as(client, "doctor@test.local", "DoctorPass1")
    assert client.get("/patient/dashboard").status_code == 403
    assert client.get("/admin/dashboard").status_code == 403
    client.get("/logout")

    # Admin blocked from patient & doctor dashboards
    login_as(client, "admin@test.local", "AdminPass1")
    assert client.get("/patient/dashboard").status_code == 403
    assert client.get("/doctor/dashboard").status_code == 403


def test_doctor_availability_and_appointment_workflow(client, app):
    target_date = future_date_str(4)
    with app.app_context():
        doctor = Doctor.query.first()
        doctor2 = Doctor.query.offset(1).first()
        patient = Patient.query.first()
        appt = Appointment(
            appointment_code="APT-DOC-FLOW",
            patient_id=patient.id,
            doctor_id=doctor.id,
            appointment_date=date.fromisoformat(target_date),
            appointment_time=time(10, 30),
            reason="Consultation for recurring headache.",
            status=Appointment.STATUS_PENDING,
        )
        db.session.add(appt)
        db.session.commit()
        appt_id = appt.id
        doc_id = doctor.id
        doc2_email = doctor2.user.email

    # Second doctor cannot access first doctor's appointment detail
    login_as(client, doc2_email, "DoctorPass2")
    assert client.get(f"/doctor/appointments/{appt_id}").status_code == 403
    client.get("/logout")

    # Assigned doctor confirms then completes appointment
    login_as(client, "doctor@test.local", "DoctorPass1")
    confirm_resp = client.post(
        f"/doctor/appointments/{appt_id}/status",
        data={"action": "confirm", "doctor_notes": "Confirmed slot."},
        follow_redirects=True,
    )
    assert confirm_resp.status_code == 200
    with app.app_context():
        assert db.session.get(Appointment, appt_id).status == Appointment.STATUS_CONFIRMED

    complete_resp = client.post(
        f"/doctor/appointments/{appt_id}/status",
        data={"action": "complete", "doctor_notes": "Prescribed hydration & rest."},
        follow_redirects=True,
    )
    assert complete_resp.status_code == 200
    with app.app_context():
        assert db.session.get(Appointment, appt_id).status == Appointment.STATUS_COMPLETED

    # Doctor updates availability schedule
    avail_data = {"is_available": "on"}
    for idx in range(7):
        avail_data[f"start_{idx}"] = "10:00"
        avail_data[f"end_{idx}"] = "12:00"
        avail_data[f"duration_{idx}"] = "30"
        if idx in (0, 1, 2, 3, 4):
            avail_data[f"active_{idx}"] = "on"

    avail_resp = client.post(
        "/doctor/availability", data=avail_data, follow_redirects=True
    )
    assert avail_resp.status_code == 200
    with app.app_context():
        sunday_av = DoctorAvailability.query.filter_by(
            doctor_id=doc_id, day_of_week=6
        ).first()
        assert sunday_av is not None
        assert sunday_av.is_active is False


def test_admin_can_add_doctor_and_export_report(client, app):
    login_as(client, "admin@test.local", "AdminPass1")
    with app.app_context():
        spec_id = Specialization.query.first().id

    resp = client.post(
        "/admin/doctors/add",
        data={
            "full_name": "Created By Admin",
            "email": "created.doc@test.local",
            "phone": "+91 98111 22334",
            "password": "DoctorNew1",
            "specialization_id": str(spec_id),
            "qualification": "MBBS, MD",
            "experience_years": "5",
            "consultation_fee": "600",
            "is_available": "on",
        },
        follow_redirects=True,
    )
    assert resp.status_code == 200
    assert b"Created By Admin" in resp.data
    with app.app_context():
        user = User.query.filter_by(email="created.doc@test.local").first()
        assert user is not None and user.role == "doctor"

    csv_resp = client.get("/admin/reports/export.csv")
    assert csv_resp.status_code == 200
    assert csv_resp.mimetype == "text/csv"
