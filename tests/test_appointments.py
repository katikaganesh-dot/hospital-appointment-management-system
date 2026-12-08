from datetime import date, time, timedelta
from extensions import db
from models import Appointment, Doctor, Patient
from tests.conftest import future_date_str, login_as


def test_appointment_booking_and_duplicate_prevention(client, app):
    target_date = future_date_str(2)
    with app.app_context():
        doctor = Doctor.query.first()
        doctor_id = doctor.id

    # Patient 1 logs in and books 09:30 slot
    login_as(client, "patient@test.local", "PatientPass1")
    resp = client.post(
        f"/patient/book/{doctor_id}",
        data={
            "appointment_date": target_date,
            "appointment_time": "09:30",
            "reason": "Routine blood pressure checkup.",
        },
        follow_redirects=True,
    )
    assert resp.status_code == 200
    assert b"booked successfully" in resp.data

    # Slots API reflects 09:30 is now unavailable
    slots_resp = client.get(f"/api/doctors/{doctor_id}/slots?date={target_date}")
    slots_data = slots_resp.get_json()
    slot_0930 = next(s for s in slots_data["slots"] if s["time"] == "09:30")
    assert slot_0930["available"] is False
    client.get("/logout")

    # Patient 2 attempts to book the exact same doctor/date/time -> blocked (409)
    login_as(client, "patient2@test.local", "PatientPass2")
    dup_resp = client.post(
        f"/patient/book/{doctor_id}",
        data={
            "appointment_date": target_date,
            "appointment_time": "09:30",
            "reason": "Conflicting slot attempt.",
        },
    )
    assert dup_resp.status_code == 409
    assert b"just booked by another patient" in dup_resp.data


def test_past_date_booking_blocked(client, app):
    with app.app_context():
        doctor_id = Doctor.query.first().id

    login_as(client, "patient@test.local", "PatientPass1")
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    resp = client.post(
        f"/patient/book/{doctor_id}",
        data={
            "appointment_date": yesterday,
            "appointment_time": "10:00",
            "reason": "Attempting past date booking.",
        },
    )
    assert resp.status_code == 400
    assert b"cannot book an appointment in the past" in resp.data


def test_appointment_cancellation_rules(client, app):
    target_date = future_date_str(3)
    with app.app_context():
        doctor = Doctor.query.first()
        pat1 = Patient.query.first()
        pat2 = Patient.query.offset(1).first()

        pending_appt = Appointment(
            appointment_code="APT-TEST-PENDING",
            patient_id=pat1.id,
            doctor_id=doctor.id,
            appointment_date=date.fromisoformat(target_date),
            appointment_time=time(10, 0),
            reason="Chest discomfort check.",
            status=Appointment.STATUS_PENDING,
        )
        completed_appt = Appointment(
            appointment_code="APT-TEST-DONE",
            patient_id=pat1.id,
            doctor_id=doctor.id,
            appointment_date=date.today() - timedelta(days=1),
            appointment_time=time(11, 0),
            reason="Previous checkup.",
            status=Appointment.STATUS_COMPLETED,
        )
        other_appt = Appointment(
            appointment_code="APT-TEST-OTHER",
            patient_id=pat2.id,
            doctor_id=doctor.id,
            appointment_date=date.fromisoformat(target_date),
            appointment_time=time(11, 30),
            reason="Bob consultation.",
            status=Appointment.STATUS_PENDING,
        )
        db.session.add_all([pending_appt, completed_appt, other_appt])
        db.session.commit()
        pending_id = pending_appt.id
        completed_id = completed_appt.id
        other_id = other_appt.id

    login_as(client, "patient@test.local", "PatientPass1")

    # Cannot cancel another patient's appointment (403)
    idor_resp = client.post(f"/patient/appointments/{other_id}/cancel")
    assert idor_resp.status_code == 403

    # Cannot cancel completed appointment (400)
    done_resp = client.post(f"/patient/appointments/{completed_id}/cancel")
    assert done_resp.status_code == 400

    # Can cancel own pending appointment
    ok_resp = client.post(
        f"/patient/appointments/{pending_id}/cancel", follow_redirects=True
    )
    assert ok_resp.status_code == 200
    with app.app_context():
        refreshed = db.session.get(Appointment, pending_id)
        assert refreshed.status == Appointment.STATUS_CANCELLED
