from datetime import date, datetime
from flask import Blueprint, current_app, flash, redirect, render_template, request, url_for
from flask_login import current_user, login_required
from sqlalchemy.orm import joinedload

from extensions import db
from models import Appointment, Doctor, DoctorAvailability, Patient, User
from utils import (
    is_valid_phone,
    role_required,
    save_doctor_photo,
    send_appointment_notification,
    validate_password_strength,
)

doctor_bp = Blueprint("doctor", __name__, url_prefix="/doctor")


def _get_current_doctor() -> Doctor:
    doctor = current_user.doctor_profile
    if not doctor:
        raise ValueError("Doctor profile not found for current user.")
    return doctor


@doctor_bp.route("/dashboard")
@login_required
@role_required("doctor")
def dashboard():
    doctor = _get_current_doctor()
    today = date.today()

    all_appts = (
        Appointment.query.options(
            joinedload(Appointment.patient).joinedload(Patient.user)
        )
        .filter_by(doctor_id=doctor.id)
        .order_by(Appointment.appointment_date.asc(), Appointment.appointment_time.asc())
        .all()
    )

    todays_appointments = [a for a in all_appts if a.appointment_date == today]
    pending_requests = [
        a for a in all_appts if a.status == Appointment.STATUS_PENDING
    ]
    confirmed_upcoming = [
        a
        for a in all_appts
        if a.status == Appointment.STATUS_CONFIRMED and a.appointment_date >= today
    ]
    completed_count = sum(1 for a in all_appts if a.status == Appointment.STATUS_COMPLETED)

    stats = {
        "today_count": len(todays_appointments),
        "pending_count": len(pending_requests),
        "confirmed_count": len(confirmed_upcoming),
        "completed_count": completed_count,
        "total_count": len(all_appts),
    }

    chart_counts = {
        "Pending": len(pending_requests),
        "Confirmed": sum(1 for a in all_appts if a.status == Appointment.STATUS_CONFIRMED),
        "Completed": completed_count,
        "Cancelled": sum(1 for a in all_appts if a.status == Appointment.STATUS_CANCELLED),
        "Rejected": sum(1 for a in all_appts if a.status == Appointment.STATUS_REJECTED),
    }

    availabilities = (
        DoctorAvailability.query.filter_by(doctor_id=doctor.id, is_active=True)
        .order_by(DoctorAvailability.day_of_week.asc())
        .all()
    )

    return render_template(
        "doctor/dashboard.html",
        doctor=doctor,
        stats=stats,
        chart_counts=chart_counts,
        todays_appointments=todays_appointments,
        pending_requests=pending_requests[:8],
        confirmed_upcoming=confirmed_upcoming[:8],
        availabilities=availabilities,
    )


@doctor_bp.route("/appointments")
@login_required
@role_required("doctor")
def appointments():
    doctor = _get_current_doctor()
    status_filter = request.args.get("status", "all").strip()
    date_filter = request.args.get("date_filter", "all").strip()
    q = request.args.get("q", "").strip()
    page = request.args.get("page", 1, type=int)

    query = (
        Appointment.query.join(Patient)
        .join(User, Patient.user_id == User.id)
        .options(joinedload(Appointment.patient).joinedload(Patient.user))
        .filter(Appointment.doctor_id == doctor.id)
    )

    if status_filter in (
        Appointment.STATUS_PENDING,
        Appointment.STATUS_CONFIRMED,
        Appointment.STATUS_COMPLETED,
        Appointment.STATUS_CANCELLED,
        Appointment.STATUS_REJECTED,
    ):
        query = query.filter(Appointment.status == status_filter)

    today = date.today()
    if date_filter == "today":
        query = query.filter(Appointment.appointment_date == today)
    elif date_filter == "upcoming":
        query = query.filter(Appointment.appointment_date >= today)
    elif date_filter == "past":
        query = query.filter(Appointment.appointment_date < today)

    if q:
        pattern = f"%{q}%"
        query = query.filter(
            db.or_(
                User.full_name.ilike(pattern),
                Appointment.appointment_code.ilike(pattern),
                Appointment.reason.ilike(pattern),
            )
        )

    pagination = query.order_by(
        Appointment.appointment_date.desc(), Appointment.appointment_time.desc()
    ).paginate(page=page, per_page=current_app.config["ITEMS_PER_PAGE"], error_out=False)

    return render_template(
        "doctor/appointments.html",
        doctor=doctor,
        appointments=pagination.items,
        pagination=pagination,
        status_filter=status_filter,
        date_filter=date_filter,
        q=q,
    )


@doctor_bp.route("/appointments/<int:appointment_id>")
@login_required
@role_required("doctor")
def appointment_detail(appointment_id: int):
    doctor = _get_current_doctor()
    appt = (
        Appointment.query.options(
            joinedload(Appointment.patient).joinedload(Patient.user)
        )
        .filter_by(id=appointment_id)
        .first_or_404()
    )
    if appt.doctor_id != doctor.id:
        return render_template("errors/403.html"), 403

    return render_template("doctor/appointment_detail.html", doctor=doctor, appointment=appt)


@doctor_bp.route("/appointments/<int:appointment_id>/status", methods=["POST"])
@login_required
@role_required("doctor")
def update_appointment_status(appointment_id: int):
    doctor = _get_current_doctor()
    appt = db.session.get(Appointment, appointment_id)
    if not appt:
        flash("Appointment not found.", "danger")
        return redirect(url_for("doctor.appointments")), 404

    if appt.doctor_id != doctor.id:
        flash("You are not authorized to manage this appointment.", "danger")
        return redirect(url_for("doctor.appointments")), 403

    action = request.form.get("action", "").strip().lower()
    doctor_notes = request.form.get("doctor_notes", "").strip()

    if action == "confirm":
        if appt.status != Appointment.STATUS_PENDING:
            flash("Only pending appointments can be confirmed.", "warning")
            return redirect(request.referrer or url_for("doctor.appointments")), 400
        appt.status = Appointment.STATUS_CONFIRMED
        event_type = "confirmed"
        msg = f"Appointment {appt.appointment_code} confirmed."
    elif action == "reject":
        if appt.status != Appointment.STATUS_PENDING:
            flash("Only pending appointments can be rejected.", "warning")
            return redirect(request.referrer or url_for("doctor.appointments")), 400
        appt.status = Appointment.STATUS_REJECTED
        event_type = "rejected"
        msg = f"Appointment {appt.appointment_code} rejected."
    elif action == "complete":
        if appt.status != Appointment.STATUS_CONFIRMED:
            flash("Only confirmed appointments can be marked as completed.", "warning")
            return redirect(request.referrer or url_for("doctor.appointments")), 400
        appt.status = Appointment.STATUS_COMPLETED
        event_type = "completed"
        msg = f"Appointment {appt.appointment_code} marked as completed."
    else:
        flash("Invalid appointment action.", "danger")
        return redirect(request.referrer or url_for("doctor.appointments")), 400

    if doctor_notes:
        appt.doctor_notes = doctor_notes

    db.session.commit()
    send_appointment_notification(appt, event_type)
    flash(msg, "success")
    return redirect(request.referrer or url_for("doctor.appointments"))


@doctor_bp.route("/availability", methods=["GET", "POST"])
@login_required
@role_required("doctor")
def availability():
    doctor = _get_current_doctor()
    existing_map = {
        a.day_of_week: a
        for a in DoctorAvailability.query.filter_by(doctor_id=doctor.id).all()
    }

    if request.method == "POST":
        doctor.is_available = bool(request.form.get("is_available"))
        errors = []
        updates = []

        for day_idx, day_name in enumerate(DoctorAvailability.DAY_NAMES):
            is_day_active = bool(request.form.get(f"active_{day_idx}"))
            start_str = request.form.get(f"start_{day_idx}", "09:00").strip()
            end_str = request.form.get(f"end_{day_idx}", "17:00").strip()
            duration = request.form.get(f"duration_{day_idx}", type=int) or 30

            try:
                start_t = datetime.strptime(start_str, "%H:%M").time()
                end_t = datetime.strptime(end_str, "%H:%M").time()
            except ValueError:
                errors.append(f"Invalid time format for {day_name}.")
                continue

            if is_day_active and end_t <= start_t:
                errors.append(f"{day_name}: End time must be after start time.")
                continue

            if duration not in (15, 20, 30, 45, 60):
                errors.append(f"{day_name}: Slot duration must be 15, 20, 30, 45, or 60 minutes.")
                continue

            updates.append((day_idx, is_day_active, start_t, end_t, duration))

        if errors:
            for err in errors:
                flash(err, "danger")
            return (
                render_template(
                    "doctor/availability.html",
                    doctor=doctor,
                    day_names=DoctorAvailability.DAY_NAMES,
                    existing_map=existing_map,
                ),
                400,
            )

        for day_idx, is_day_active, start_t, end_t, duration in updates:
            record = existing_map.get(day_idx)
            if record:
                record.is_active = is_day_active
                record.start_time = start_t
                record.end_time = end_t
                record.slot_duration_minutes = duration
            elif is_day_active:
                db.session.add(
                    DoctorAvailability(
                        doctor_id=doctor.id,
                        day_of_week=day_idx,
                        start_time=start_t,
                        end_time=end_t,
                        slot_duration_minutes=duration,
                        is_active=True,
                    )
                )

        db.session.commit()
        flash("Your consultation schedule and availability have been saved.", "success")
        return redirect(url_for("doctor.availability"))

    return render_template(
        "doctor/availability.html",
        doctor=doctor,
        day_names=DoctorAvailability.DAY_NAMES,
        existing_map=existing_map,
    )


@doctor_bp.route("/profile", methods=["GET", "POST"])
@login_required
@role_required("doctor")
def profile():
    doctor = _get_current_doctor()

    if request.method == "POST":
        full_name = request.form.get("full_name", "").strip()
        phone = request.form.get("phone", "").strip()
        qualification = request.form.get("qualification", "").strip()
        experience_years = request.form.get("experience_years", type=int)
        consultation_fee = request.form.get("consultation_fee", type=float)
        bio = request.form.get("bio", "").strip() or None
        is_available = bool(request.form.get("is_available"))

        current_password = request.form.get("current_password", "")
        new_password = request.form.get("new_password", "")
        confirm_password = request.form.get("confirm_password", "")

        errors = []
        if len(full_name) < 2:
            errors.append("Full name must be at least 2 characters.")
        if not is_valid_phone(phone):
            errors.append("Please enter a valid phone number.")
        if len(qualification) < 2:
            errors.append("Qualification is required.")
        if experience_years is None or experience_years < 0:
            errors.append("Experience years must be 0 or greater.")
        if consultation_fee is None or consultation_fee < 0:
            errors.append("Consultation fee must be 0 or greater.")

        if new_password or current_password:
            if not current_user.check_password(current_password):
                errors.append("Current password is incorrect.")
            valid_pw, pw_msg = validate_password_strength(new_password)
            if not valid_pw:
                errors.append(pw_msg)
            if new_password != confirm_password:
                errors.append("New password and confirmation do not match.")

        photo_file = request.files.get("profile_photo")
        saved_photo = None
        if photo_file and photo_file.filename:
            try:
                saved_photo = save_doctor_photo(photo_file)
            except ValueError as exc:
                errors.append(str(exc))

        if errors:
            for err in errors:
                flash(err, "danger")
            return render_template("doctor/profile.html", doctor=doctor), 400

        current_user.full_name = full_name
        current_user.phone = phone
        doctor.qualification = qualification
        doctor.experience_years = experience_years
        doctor.consultation_fee = consultation_fee
        doctor.bio = bio
        doctor.is_available = is_available
        if saved_photo:
            doctor.profile_photo = saved_photo
        if new_password:
            current_user.set_password(new_password)

        db.session.commit()
        flash("Doctor profile updated successfully.", "success")
        return redirect(url_for("doctor.profile"))

    return render_template("doctor/profile.html", doctor=doctor)
