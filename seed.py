import os
from datetime import date, time, timedelta
from extensions import db
from models import (
    User,
    Specialization,
    Patient,
    Doctor,
    DoctorAvailability,
    Appointment,
)
from utils import generate_appointment_code


SAMPLE_SPECIALIZATIONS = [
    (
        "Cardiology",
        "Comprehensive heart care, ECG evaluation, hypertension, and cardiac rehabilitation.",
        "bi-heart-pulse",
    ),
    (
        "Neurology",
        "Diagnosis and management of brain, spine, migraine, and nervous system disorders.",
        "bi-activity",
    ),
    (
        "Orthopedics",
        "Joint replacement, fracture management, sports medicine, and spine care.",
        "bi-bandaid",
    ),
    (
        "Pediatrics",
        "Preventive wellness, immunizations, and specialized medical care for children.",
        "bi-emoji-smile",
    ),
    (
        "Dermatology",
        "Clinical skin, hair, and nail treatments along with allergy evaluations.",
        "bi-sun",
    ),
    (
        "General Medicine",
        "Primary healthcare, fever & infection care, diabetes, and preventive checkups.",
        "bi-clipboard2-pulse",
    ),
]


def create_admin_account(email: str, password: str, full_name: str, phone: str = "+91 80000 00001"):
    """Securely create or verify the administrator account (not exposed to public registration)."""
    existing = User.query.filter_by(email=email.lower().strip()).first()
    if existing:
        return existing, False

    admin_user = User(
        full_name=full_name.strip(),
        email=email.lower().strip(),
        phone=phone,
        role="admin",
        is_active=True,
    )
    admin_user.set_password(password)
    db.session.add(admin_user)
    db.session.commit()
    return admin_user, True


def seed_sample_data():
    """
    Populate the database with clearly identified FICTIONAL sample records
    for B.Tech demonstration and testing. Safe to run repeatedly (idempotent).
    """
    # 1. Admin Account (from env or dev default)
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@medicarehospital.local")
    admin_password = os.environ.get("ADMIN_PASSWORD", "AdminDemo@123")
    admin_name = os.environ.get("ADMIN_NAME", "System Administrator")
    create_admin_account(admin_email, admin_password, admin_name)

    # 2. Specializations
    spec_map = {}
    for name, desc, icon in SAMPLE_SPECIALIZATIONS:
        spec = Specialization.query.filter_by(name=name).first()
        if not spec:
            spec = Specialization(name=name, description=desc, icon_class=icon, is_active=True)
            db.session.add(spec)
            db.session.flush()
        spec_map[name] = spec

    # 3. Fictional Sample Doctors
    sample_doctors = [
        {
            "full_name": "Ananya Sharma",
            "email": "dr.ananya@medicarehospital.local",
            "phone": "+91 98450 11001",
            "specialization": "Cardiology",
            "qualification": "MBBS, MD (Internal Medicine), DM (Cardiology)",
            "experience_years": 12,
            "consultation_fee": 900.00,
            "bio": "Fictional sample cardiologist specializing in preventive cardiology and non-invasive heart diagnostics.",
            "days": [0, 1, 2, 3, 4],  # Mon-Fri
            "start": time(9, 0),
            "end": time(13, 0),
        },
        {
            "full_name": "Vikram Rao",
            "email": "dr.vikram@medicarehospital.local",
            "phone": "+91 98450 11002",
            "specialization": "Neurology",
            "qualification": "MBBS, DM (Neurology)",
            "experience_years": 10,
            "consultation_fee": 850.00,
            "bio": "Fictional sample neurologist focused on headache clinics, stroke prevention, and neuromuscular care.",
            "days": [0, 1, 3, 4, 5],  # Mon, Tue, Thu, Fri, Sat
            "start": time(10, 0),
            "end": time(14, 0),
        },
        {
            "full_name": "Meera Nair",
            "email": "dr.meera@medicarehospital.local",
            "phone": "+91 98450 11003",
            "specialization": "Pediatrics",
            "qualification": "MBBS, MD (Pediatrics)",
            "experience_years": 8,
            "consultation_fee": 650.00,
            "bio": "Fictional sample pediatrician dedicated to child nutrition, immunization, and developmental wellness.",
            "days": [0, 1, 2, 3, 4, 5],
            "start": time(9, 30),
            "end": time(13, 30),
        },
        {
            "full_name": "Rohan Kulkarni",
            "email": "dr.rohan@medicarehospital.local",
            "phone": "+91 98450 11004",
            "specialization": "Orthopedics",
            "qualification": "MBBS, MS (Orthopedics)",
            "experience_years": 14,
            "consultation_fee": 800.00,
            "bio": "Fictional sample orthopedic surgeon experienced in sports injuries and minimally invasive joint care.",
            "days": [1, 2, 4, 5],
            "start": time(14, 0),
            "end": time(18, 0),
        },
        {
            "full_name": "Priya Deshmukh",
            "email": "dr.priya@medicarehospital.local",
            "phone": "+91 98450 11005",
            "specialization": "Dermatology",
            "qualification": "MBBS, MD (Dermatology)",
            "experience_years": 7,
            "consultation_fee": 700.00,
            "bio": "Fictional sample dermatologist offering evidence-based clinical skincare and allergy management.",
            "days": [0, 2, 3, 5],
            "start": time(11, 0),
            "end": time(16, 0),
        },
        {
            "full_name": "Arjun Verma",
            "email": "dr.arjun@medicarehospital.local",
            "phone": "+91 98450 11006",
            "specialization": "General Medicine",
            "qualification": "MBBS, MD (General Medicine)",
            "experience_years": 9,
            "consultation_fee": 500.00,
            "bio": "Fictional sample physician for primary consultations, chronic diabetes management, and routine checkups.",
            "days": [0, 1, 2, 3, 4, 5],
            "start": time(9, 0),
            "end": time(17, 0),
        },
    ]

    created_doctors = []
    for doc_data in sample_doctors:
        user = User.query.filter_by(email=doc_data["email"]).first()
        if not user:
            user = User(
                full_name=doc_data["full_name"],
                email=doc_data["email"],
                phone=doc_data["phone"],
                role="doctor",
                is_active=True,
            )
            user.set_password("DoctorDemo@123")
            db.session.add(user)
            db.session.flush()

            doctor = Doctor(
                user_id=user.id,
                specialization_id=spec_map[doc_data["specialization"]].id,
                qualification=doc_data["qualification"],
                experience_years=doc_data["experience_years"],
                consultation_fee=doc_data["consultation_fee"],
                bio=doc_data["bio"],
                profile_photo="default-doctor.svg",
                is_available=True,
            )
            db.session.add(doctor)
            db.session.flush()

            for day in doc_data["days"]:
                db.session.add(
                    DoctorAvailability(
                        doctor_id=doctor.id,
                        day_of_week=day,
                        start_time=doc_data["start"],
                        end_time=doc_data["end"],
                        slot_duration_minutes=30,
                        is_active=True,
                    )
                )
            created_doctors.append(doctor)
        else:
            created_doctors.append(user.doctor_profile)

    # 4. Fictional Sample Patients
    sample_patients = [
        {
            "full_name": "Aarav Patel",
            "email": "aarav.patient@example.local",
            "phone": "+91 99001 22001",
            "dob": date(1998, 5, 14),
            "gender": "Male",
            "address": "42 Residency Layout, Indiranagar, Bengaluru (Sample)",
            "blood_group": "O+",
        },
        {
            "full_name": "Sneha Iyer",
            "email": "sneha.patient@example.local",
            "phone": "+91 99001 22002",
            "dob": date(1995, 11, 22),
            "gender": "Female",
            "address": "18 Lakeview Apartments, Koramangala, Bengaluru (Sample)",
            "blood_group": "A+",
        },
        {
            "full_name": "Karthik Menon",
            "email": "karthik.patient@example.local",
            "phone": "+91 99001 22003",
            "dob": date(1989, 2, 9),
            "gender": "Male",
            "address": "77 Park Avenue, Jayanagar, Bengaluru (Sample)",
            "blood_group": "B+",
        },
    ]

    created_patients = []
    for pat_data in sample_patients:
        user = User.query.filter_by(email=pat_data["email"]).first()
        if not user:
            user = User(
                full_name=pat_data["full_name"],
                email=pat_data["email"],
                phone=pat_data["phone"],
                role="patient",
                is_active=True,
            )
            user.set_password("PatientDemo@123")
            db.session.add(user)
            db.session.flush()

            patient = Patient(
                user_id=user.id,
                date_of_birth=pat_data["dob"],
                gender=pat_data["gender"],
                address=pat_data["address"],
                blood_group=pat_data["blood_group"],
            )
            db.session.add(patient)
            db.session.flush()
            created_patients.append(patient)
        else:
            created_patients.append(user.patient_profile)

    # 5. Fictional Sample Appointments (only if none exist yet)
    if Appointment.query.count() == 0 and created_doctors and created_patients:
        today = date.today()
        # Find next weekday dates matching doctor availability
        def next_matching_date(start_offset: int, allowed_days):
            d = today + timedelta(days=start_offset)
            while d.weekday() not in allowed_days:
                d += timedelta(days=1)
            return d

        sample_appts = [
            Appointment(
                appointment_code=generate_appointment_code(),
                patient_id=created_patients[0].id,
                doctor_id=created_doctors[0].id,
                appointment_date=next_matching_date(1, [0, 1, 2, 3, 4]),
                appointment_time=time(9, 30),
                reason="Routine annual cardiac checkup and ECG review (Sample Data).",
                status=Appointment.STATUS_CONFIRMED,
            ),
            Appointment(
                appointment_code=generate_appointment_code(),
                patient_id=created_patients[1].id,
                doctor_id=created_doctors[2].id,
                appointment_date=next_matching_date(2, [0, 1, 2, 3, 4, 5]),
                appointment_time=time(10, 0),
                reason="Pediatric seasonal allergy consultation (Sample Data).",
                status=Appointment.STATUS_PENDING,
            ),
            Appointment(
                appointment_code=generate_appointment_code(),
                patient_id=created_patients[2].id,
                doctor_id=created_doctors[5].id,
                appointment_date=today - timedelta(days=3),
                appointment_time=time(11, 0),
                reason="Follow-up for blood pressure and fasting sugar test (Sample Data).",
                doctor_notes="Vitals stable. Continue current diet plan and light walking.",
                status=Appointment.STATUS_COMPLETED,
            ),
            Appointment(
                appointment_code=generate_appointment_code(),
                patient_id=created_patients[0].id,
                doctor_id=created_doctors[1].id,
                appointment_date=next_matching_date(3, [0, 1, 3, 4, 5]),
                appointment_time=time(10, 30),
                reason="Recurring migraine evaluation (Sample Data).",
                status=Appointment.STATUS_PENDING,
            ),
        ]
        db.session.add_all(sample_appts)

    db.session.commit()
