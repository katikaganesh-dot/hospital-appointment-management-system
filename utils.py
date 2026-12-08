import os
import re
import uuid
from datetime import datetime, date, time, timedelta
from functools import wraps
from flask import abort, current_app, flash, redirect, url_for
from flask_login import current_user
from flask_mail import Message
from werkzeug.utils import secure_filename
from extensions import mail
from models import Appointment, DoctorAvailability


EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
PHONE_REGEX = re.compile(r"^[0-9+\-\s()]{7,20}$")


def role_required(*roles):
    """Restrict route access to authenticated users holding one of `roles`."""

    def decorator(view_func):
        @wraps(view_func)
        def wrapped_view(*args, **kwargs):
            if not current_user.is_authenticated:
                flash("Please sign in to continue.", "warning")
                return redirect(url_for("auth.login"))
            if not current_user.is_active:
                flash("Your account is deactivated. Contact support.", "danger")
                return redirect(url_for("auth.logout"))
            if current_user.role not in roles:
                abort(403)
            return view_func(*args, **kwargs)

        return wrapped_view

    return decorator


def redirect_to_role_dashboard(role: str):
    """Return redirect response to the dashboard matching user role."""
    if role == "admin":
        return redirect(url_for("admin.dashboard"))
    if role == "doctor":
        return redirect(url_for("doctor.dashboard"))
    return redirect(url_for("patient.dashboard"))


def is_valid_email(email: str) -> bool:
    return bool(email and EMAIL_REGEX.match(email.strip()))


def is_valid_phone(phone: str) -> bool:
    return bool(phone and PHONE_REGEX.match(phone.strip()))


def validate_password_strength(password: str):
    """Return (is_valid, error_message) for password policy."""
    if not password or len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not any(ch.isalpha() for ch in password) or not any(ch.isdigit() for ch in password):
        return False, "Password must include at least one letter and one number."
    return True, ""


def generate_appointment_code() -> str:
    """Generate a readable unique appointment code like APT-20261208-A1B2."""
    date_part = datetime.now().strftime("%Y%m%d")
    rand_part = uuid.uuid4().hex[:5].upper()
    return f"APT-{date_part}-{rand_part}"


def generate_time_slots_for_date(doctor_id: int, target_date: date):
    """
    Compute all available and booked time slots for a doctor on `target_date`.
    Returns list of dicts: [{"time": "09:00", "label": "09:00 AM", "available": True, "reason": ""}]
    """
    now = datetime.now()
    if target_date < now.date():
        return []

    day_of_week = target_date.weekday()
    availability = DoctorAvailability.query.filter_by(
        doctor_id=doctor_id, day_of_week=day_of_week, is_active=True
    ).first()

    if not availability:
        return []

    # Fetch active appointments already booked for that doctor on target_date
    booked_appointments = Appointment.query.filter(
        Appointment.doctor_id == doctor_id,
        Appointment.appointment_date == target_date,
        Appointment.status.in_(Appointment.ACTIVE_SLOT_STATUSES),
    ).all()
    booked_times = {appt.appointment_time.strftime("%H:%M") for appt in booked_appointments}

    slots = []
    current_dt = datetime.combine(target_date, availability.start_time)
    end_dt = datetime.combine(target_date, availability.end_time)
    step = timedelta(minutes=availability.slot_duration_minutes)

    while current_dt + step <= end_dt:
        slot_time_str = current_dt.strftime("%H:%M")
        slot_label = current_dt.strftime("%I:%M %p")
        is_past_today = target_date == now.date() and current_dt <= now
        is_booked = slot_time_str in booked_times

        reason = ""
        if is_past_today:
            reason = "Past time"
        elif is_booked:
            reason = "Booked"

        slots.append(
            {
                "time": slot_time_str,
                "label": slot_label,
                "available": not (is_past_today or is_booked),
                "reason": reason,
            }
        )
        current_dt += step

    return slots


def save_doctor_photo(file_storage) -> str:
    """Validate and save uploaded doctor photo, returning saved filename or default."""
    if not file_storage or not file_storage.filename:
        return "default-doctor.svg"

    filename = secure_filename(file_storage.filename)
    if "." not in filename:
        return "default-doctor.svg"

    ext = filename.rsplit(".", 1)[1].lower()
    if ext not in current_app.config["ALLOWED_EXTENSIONS"]:
        raise ValueError("Unsupported image format. Use PNG, JPG, JPEG, WEBP, or SVG.")

    upload_dir = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_dir, exist_ok=True)
    unique_name = f"doc_{uuid.uuid4().hex[:12]}.{ext}"
    file_storage.save(os.path.join(upload_dir, unique_name))
    return unique_name


def send_appointment_notification(appointment: Appointment, event_type: str) -> bool:
    """
    Send an email notification when an appointment is booked, confirmed, rejected, or cancelled.
    When MAIL_SUPPRESS_SEND is True (default for local dev), logs cleanly without failing.
    """
    patient_user = appointment.patient.user
    doctor_user = appointment.doctor.user
    hospital_name = current_app.config.get("HOSPITAL_NAME", "MediCare Plus Hospital")

    subject_map = {
        "booked": f"[{hospital_name}] Appointment Request Received ({appointment.appointment_code})",
        "confirmed": f"[{hospital_name}] Appointment Confirmed ({appointment.appointment_code})",
        "rejected": f"[{hospital_name}] Appointment Request Declined ({appointment.appointment_code})",
        "cancelled": f"[{hospital_name}] Appointment Cancelled ({appointment.appointment_code})",
        "completed": f"[{hospital_name}] Consultation Completed ({appointment.appointment_code})",
    }
    subject = subject_map.get(
        event_type, f"[{hospital_name}] Appointment Update ({appointment.appointment_code})"
    )

    body = (
        f"Dear {patient_user.full_name},\n\n"
        f"Your appointment ({appointment.appointment_code}) with Dr. {doctor_user.full_name} "
        f"({appointment.doctor.specialization.name}) is currently marked as: {appointment.status}.\n\n"
        f"Date: {appointment.appointment_date.strftime('%B %d, %Y')}\n"
        f"Time: {appointment.appointment_time.strftime('%I:%M %p')}\n"
        f"Reason: {appointment.reason}\n\n"
        f"Thank you,\n{hospital_name}"
    )

    if current_app.config.get("MAIL_SUPPRESS_SEND", True):
        current_app.logger.info(
            "Notification [%s] to %s: %s", event_type, patient_user.email, subject
        )
        return True

    try:
        msg = Message(subject=subject, recipients=[patient_user.email], body=body)
        mail.send(msg)
        return True
    except Exception as exc:
        current_app.logger.warning("Failed to send email notification: %s", exc)
        return False
