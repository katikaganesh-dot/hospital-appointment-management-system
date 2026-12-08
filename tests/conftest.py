import os
import sys
from datetime import date, time, timedelta
import pytest

# Ensure project root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from extensions import db
from models import (
    Appointment,
    Doctor,
    DoctorAvailability,
    Patient,
    Specialization,
    User,
)


@pytest.fixture()
def app():
    """Create and configure a clean Flask app instance with in-memory SQLite DB."""
    test_app = create_app("testing")
    with test_app.app_context():
        db.create_all()
        _seed_test_fixtures()
        yield test_app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def _seed_test_fixtures():
    spec = Specialization(
        name="Cardiology",
        description="Heart and vascular care",
        icon_class="bi-heart-pulse",
        is_active=True,
    )
    db.session.add(spec)
    db.session.flush()

    # Admin user
    admin_user = User(
        full_name="Test Admin",
        email="admin@test.local",
        phone="+91 90000 00001",
        role="admin",
        is_active=True,
    )
    admin_user.set_password("AdminPass1")
    db.session.add(admin_user)

    # Doctor user + profile + availability (all 7 days for predictable test dates)
    doc_user = User(
        full_name="Test Doctor",
        email="doctor@test.local",
        phone="+91 90000 00002",
        role="doctor",
        is_active=True,
    )
    doc_user.set_password("DoctorPass1")
    db.session.add(doc_user)
    db.session.flush()

    doctor = Doctor(
        user_id=doc_user.id,
        specialization_id=spec.id,
        qualification="MBBS, MD",
        experience_years=10,
        consultation_fee=750.00,
        is_available=True,
    )
    db.session.add(doctor)
    db.session.flush()

    for day in range(7):
        db.session.add(
            DoctorAvailability(
                doctor_id=doctor.id,
                day_of_week=day,
                start_time=time(9, 0),
                end_time=time(13, 0),
                slot_duration_minutes=30,
                is_active=True,
            )
        )

    # Second Doctor (to test cross-doctor isolation)
    doc2_user = User(
        full_name="Second Doctor",
        email="doctor2@test.local",
        phone="+91 90000 00005",
        role="doctor",
        is_active=True,
    )
    doc2_user.set_password("DoctorPass2")
    db.session.add(doc2_user)
    db.session.flush()

    doctor2 = Doctor(
        user_id=doc2_user.id,
        specialization_id=spec.id,
        qualification="MBBS, DM",
        experience_years=6,
        consultation_fee=600.00,
        is_available=True,
    )
    db.session.add(doctor2)

    # Patient 1
    pat1_user = User(
        full_name="Alice Patient",
        email="patient@test.local",
        phone="+91 90000 00003",
        role="patient",
        is_active=True,
    )
    pat1_user.set_password("PatientPass1")
    db.session.add(pat1_user)
    db.session.flush()

    patient1 = Patient(
        user_id=pat1_user.id,
        date_of_birth=date(1996, 4, 10),
        gender="Female",
        address="101 Test Street, Bengaluru",
    )
    db.session.add(patient1)

    # Patient 2 (to test duplicate slot & IDOR isolation)
    pat2_user = User(
        full_name="Bob Patient",
        email="patient2@test.local",
        phone="+91 90000 00004",
        role="patient",
        is_active=True,
    )
    pat2_user.set_password("PatientPass2")
    db.session.add(pat2_user)
    db.session.flush()

    patient2 = Patient(
        user_id=pat2_user.id,
        date_of_birth=date(1992, 8, 20),
        gender="Male",
        address="202 Test Street, Bengaluru",
    )
    db.session.add(patient2)
    db.session.commit()


def login_as(client, email: str, password: str):
    return client.post(
        "/login",
        data={"email": email, "password": password},
        follow_redirects=False,
    )


def future_date_str(days_ahead: int = 2) -> str:
    return (date.today() + timedelta(days=days_ahead)).isoformat()
