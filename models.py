from datetime import datetime, timezone
from flask_login import UserMixin
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db, login_manager


def utc_now():
    """Return current UTC datetime (naive UTC for MySQL DATETIME compatibility)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class TimestampMixin:
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )


class User(UserMixin, TimestampMixin, db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(150), nullable=False, unique=True, index=True)
    phone = db.Column(db.String(20), nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(
        db.Enum("patient", "doctor", "admin", name="user_role_enum"),
        nullable=False,
        default="patient",
        index=True,
    )
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    # Relationships
    patient_profile = db.relationship(
        "Patient", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    doctor_profile = db.relationship(
        "Doctor", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    def get_id(self) -> str:
        return str(self.id)

    def __repr__(self) -> str:
        return f"<User {self.id} {self.email} ({self.role})>"


@login_manager.user_loader
def load_user(user_id: str):
    if not user_id or not user_id.isdigit():
        return None
    user = db.session.get(User, int(user_id))
    if user and user.is_active:
        return user
    return None


class Specialization(TimestampMixin, db.Model):
    __tablename__ = "specializations"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False, unique=True)
    description = db.Column(db.Text, nullable=True)
    icon_class = db.Column(db.String(60), nullable=False, default="bi-heart-pulse")
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    doctors = db.relationship("Doctor", back_populates="specialization", lazy="dynamic")

    def __repr__(self) -> str:
        return f"<Specialization {self.name}>"


class Patient(TimestampMixin, db.Model):
    __tablename__ = "patients"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        unique=True,
    )
    date_of_birth = db.Column(db.Date, nullable=False)
    gender = db.Column(
        db.Enum("Male", "Female", "Other", name="gender_enum"), nullable=False
    )
    address = db.Column(db.String(255), nullable=False)
    blood_group = db.Column(db.String(10), nullable=True)
    emergency_contact = db.Column(db.String(20), nullable=True)

    user = db.relationship("User", back_populates="patient_profile")
    appointments = db.relationship(
        "Appointment",
        back_populates="patient",
        cascade="all, delete-orphan",
        order_by="desc(Appointment.appointment_date), desc(Appointment.appointment_time)",
    )

    @property
    def age(self) -> int:
        today = datetime.today().date()
        dob = self.date_of_birth
        return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))

    def __repr__(self) -> str:
        return f"<Patient {self.id} user_id={self.user_id}>"


class Doctor(TimestampMixin, db.Model):
    __tablename__ = "doctors"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        unique=True,
    )
    specialization_id = db.Column(
        db.Integer,
        db.ForeignKey("specializations.id", ondelete="RESTRICT", onupdate="CASCADE"),
        nullable=False,
    )
    qualification = db.Column(db.String(150), nullable=False)
    experience_years = db.Column(db.Integer, nullable=False, default=0)
    consultation_fee = db.Column(db.Numeric(10, 2), nullable=False, default=500.00)
    profile_photo = db.Column(
        db.String(255), nullable=False, default="default-doctor.svg"
    )
    bio = db.Column(db.Text, nullable=True)
    is_available = db.Column(db.Boolean, nullable=False, default=True)

    user = db.relationship("User", back_populates="doctor_profile")
    specialization = db.relationship("Specialization", back_populates="doctors")
    availabilities = db.relationship(
        "DoctorAvailability",
        back_populates="doctor",
        cascade="all, delete-orphan",
        order_by="DoctorAvailability.day_of_week",
    )
    appointments = db.relationship(
        "Appointment",
        back_populates="doctor",
        cascade="all, delete-orphan",
        order_by="desc(Appointment.appointment_date), desc(Appointment.appointment_time)",
    )

    def __repr__(self) -> str:
        return f"<Doctor {self.id} user_id={self.user_id}>"


class DoctorAvailability(TimestampMixin, db.Model):
    __tablename__ = "doctor_availability"
    __table_args__ = (
        db.UniqueConstraint("doctor_id", "day_of_week", name="uq_doctor_day"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    doctor_id = db.Column(
        db.Integer,
        db.ForeignKey("doctors.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    day_of_week = db.Column(db.Integer, nullable=False)  # 0=Monday .. 6=Sunday
    start_time = db.Column(db.Time, nullable=False)
    end_time = db.Column(db.Time, nullable=False)
    slot_duration_minutes = db.Column(db.Integer, nullable=False, default=30)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    doctor = db.relationship("Doctor", back_populates="availabilities")

    DAY_NAMES = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
    ]

    @property
    def day_name(self) -> str:
        return self.DAY_NAMES[self.day_of_week]

    def __repr__(self) -> str:
        return f"<DoctorAvailability doctor={self.doctor_id} day={self.day_of_week}>"


class Appointment(TimestampMixin, db.Model):
    __tablename__ = "appointments"
    __table_args__ = (
        db.Index(
            "idx_appointments_doctor_date_time",
            "doctor_id",
            "appointment_date",
            "appointment_time",
        ),
    )

    STATUS_PENDING = "Pending"
    STATUS_CONFIRMED = "Confirmed"
    STATUS_REJECTED = "Rejected"
    STATUS_CANCELLED = "Cancelled"
    STATUS_COMPLETED = "Completed"

    ACTIVE_SLOT_STATUSES = (STATUS_PENDING, STATUS_CONFIRMED, STATUS_COMPLETED)

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    appointment_code = db.Column(db.String(24), nullable=False, unique=True)
    patient_id = db.Column(
        db.Integer,
        db.ForeignKey("patients.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    doctor_id = db.Column(
        db.Integer,
        db.ForeignKey("doctors.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    appointment_date = db.Column(db.Date, nullable=False, index=True)
    appointment_time = db.Column(db.Time, nullable=False)
    reason = db.Column(db.Text, nullable=False)
    doctor_notes = db.Column(db.Text, nullable=True)
    status = db.Column(
        db.Enum(
            "Pending",
            "Confirmed",
            "Rejected",
            "Cancelled",
            "Completed",
            name="appointment_status_enum",
        ),
        nullable=False,
        default="Pending",
        index=True,
    )
    booking_date = db.Column(db.DateTime, nullable=False, default=utc_now)

    patient = db.relationship("Patient", back_populates="appointments")
    doctor = db.relationship("Doctor", back_populates="appointments")

    @property
    def status_badge_class(self) -> str:
        mapping = {
            self.STATUS_PENDING: "bg-warning-subtle text-warning-emphasis border border-warning-subtle",
            self.STATUS_CONFIRMED: "bg-primary-subtle text-primary-emphasis border border-primary-subtle",
            self.STATUS_COMPLETED: "bg-success-subtle text-success-emphasis border border-success-subtle",
            self.STATUS_REJECTED: "bg-danger-subtle text-danger-emphasis border border-danger-subtle",
            self.STATUS_CANCELLED: "bg-secondary-subtle text-secondary-emphasis border border-secondary-subtle",
        }
        return mapping.get(self.status, "bg-light text-dark")

    def __repr__(self) -> str:
        return f"<Appointment {self.appointment_code} ({self.status})>"
