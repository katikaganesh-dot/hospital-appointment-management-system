from models import Patient, User
from tests.conftest import login_as


def test_homepage_and_database_connectivity(client, app):
    response = client.get("/")
    assert response.status_code == 200
    assert b"Your Health, Our Priority" in response.data
    with app.app_context():
        assert User.query.count() >= 5


def test_patient_registration_success(client, app):
    response = client.post(
        "/register",
        data={
            "full_name": "New Test Patient",
            "email": "newpatient@test.local",
            "phone": "+91 98765 12345",
            "date_of_birth": "1999-01-15",
            "gender": "Male",
            "address": "45 Maple Road, Bengaluru",
            "password": "Password123",
            "confirm_password": "Password123",
        },
        follow_redirects=True,
    )
    assert response.status_code == 200
    assert b"Registration successful" in response.data
    with app.app_context():
        user = User.query.filter_by(email="newpatient@test.local").first()
        assert user is not None
        assert user.role == "patient"
        assert user.password_hash != "Password123"
        assert Patient.query.filter_by(user_id=user.id).first() is not None


def test_patient_registration_duplicate_email_and_weak_password(client):
    dup_resp = client.post(
        "/register",
        data={
            "full_name": "Duplicate User",
            "email": "patient@test.local",
            "phone": "+91 98765 12345",
            "date_of_birth": "1999-01-15",
            "gender": "Female",
            "address": "45 Maple Road, Bengaluru",
            "password": "Password123",
            "confirm_password": "Password123",
        },
    )
    assert dup_resp.status_code == 400
    assert b"already registered" in dup_resp.data

    weak_resp = client.post(
        "/register",
        data={
            "full_name": "Weak PW User",
            "email": "weakpw@test.local",
            "phone": "+91 98765 12345",
            "date_of_birth": "1999-01-15",
            "gender": "Other",
            "address": "45 Maple Road, Bengaluru",
            "password": "short",
            "confirm_password": "short",
        },
    )
    assert weak_resp.status_code == 400


def test_role_logins_and_redirects(client):
    p_resp = login_as(client, "patient@test.local", "PatientPass1")
    assert p_resp.status_code == 302
    assert "/patient/dashboard" in p_resp.location
    client.get("/logout")

    d_resp = login_as(client, "doctor@test.local", "DoctorPass1")
    assert d_resp.status_code == 302
    assert "/doctor/dashboard" in d_resp.location
    client.get("/logout")

    a_resp = login_as(client, "admin@test.local", "AdminPass1")
    assert a_resp.status_code == 302
    assert "/admin/dashboard" in a_resp.location


def test_invalid_login_handling(client):
    resp = login_as(client, "patient@test.local", "WrongPassword99")
    assert resp.status_code == 401
    assert b"Invalid email or password" in resp.data
