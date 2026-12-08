from datetime import date, datetime
from flask import Blueprint, current_app, flash, redirect, render_template, request, url_for
from flask_login import current_user, login_required
from sqlalchemy.orm import joinedload

from extensions import db, limiter
from models import Appointment, Doctor, DoctorAvailability, Patient, Specialization, User
from utils import (
    generate_appointment_code,
    generate_time_slots_for_date,
    is_valid_phone,
    role_required,
    send_appointment_notification,
    validate_password_strength,
)

patient_bp = Blueprint("patient", __name__, url_prefix="/patient")


def _get_current_patient() -> Patient:
    patient = current_user.patient_profile
    if not patient:
        raise ValueError("Patient profile not found for current user.")
    return patient


@patient_bp.route("/dashboard")
@login_required
@role_required("patient")
def dashboard():
    patient = _get_current_patient()
    today = date.today()

    all_appts = (
        Appointment.query.options(
            joinedload(Appointment.doctor).joinedload(Doctor.user),
            joinedload(Appointment.doctor).joinedload(Doctor.specialization),
        )
        .filter_by(patient_id=patient.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )

    upcoming_appointments = [
        a
        for a in all_appts
        if a.appointment_date >= today
        and a.status in (Appointment.STATUS_PENDING, Appointment.STATUS_CONFIRMED)
    ]
    upcoming_appointments.sort(key=lambda a: (a.appointment_date, a.appointment_time))

    history_appointments = [
        a
        for a in all_appts
        if a.appointment_date < today
        or a.status in (Appointment.STATUS_COMPLETED, Appointment.STATUS_CANCELLED, Appointment.STATUS_REJECTED)
    ]

    status_counts = {
        "total": len(all_appts),
        "upcoming": len(upcoming_appointments),
        "pending": sum(1 for a in all_appts if a.status == Appointment.STATUS_PENDING),
        "confirmed": sum(1 for a in all_appts if a.status == Appointment.STATUS_CONFIRMED),
        "completed": sum(1 for a in all_appts if a.status == Appointment.STATUS_COMPLETED),
        "cancelled": sum(1 for a in all_appts if a.status == Appointment.STATUS_CANCELLED),
        "rejected": sum(1 for a in all_appts if a.status == Appointment.STATUS_REJECTED),
    }

    available_doctors = (
        Doctor.query.join(User)
        .options(joinedload(Doctor.user), joinedload(Doctor.specialization))
        .filter(User.is_active.is_(True), Doctor.is_available.is_(True))
        .order_by(Doctor.experience_years.desc())
        .limit(6)
        .all()
    )
    specializations = (
        Specialization.query.filter_by(is_active=True)
        .order_by(Specialization.name.asc())
        .all()
    )

    return render_template(
        "patient/dashboard.html",
        patient=patient,
        stats=status_counts,
        upcoming_appointments=upcoming_appointments[:6],
        history_appointments=history_appointments[:6],
        available_doctors=available_doctors,
        specializations=specializations,
    )


@patient_bp.route("/doctors")
@login_required
@role_required("patient")
def doctors():
    q = request.args.get("q", "").strip()
    spec_id = request.args.get("specialization_id", type=int)
    page = request.args.get("page", 1, type=int)

    query = (
        Doctor.query.join(User)
        .join(Specialization)
        .options(joinedload(Doctor.user), joinedload(Doctor.specialization))
        .filter(User.is_active.is_(True))
    )
    if q:
        pattern = f"%{q}%"
        query = query.filter(
            db.or_(
                User.full_name.ilike(pattern),
                Specialization.name.ilike(pattern),
                Doctor.qualification.ilike(pattern),
            )
        )
    if spec_id:
        query = query.filter(Doctor.specialization_id == spec_id)

    pagination = query.order_by(Doctor.is_available.desc(), User.full_name.asc()).paginate(
        page=page, per_page=current_app.config["ITEMS_PER_PAGE"], error_out=False
    )
    specializations = (
        Specialization.query.filter_by(is_active=True)
        .order_by(Specialization.name.asc())
        .all()
    )

    return render_template(
        "patient/doctors.html",
        doctors=pagination.items,
        pagination=pagination,
        specializations=specializations,
        q=q,
        selected_spec_id=spec_id,
    )


@patient_bp.route("/book/<int:doctor_id>", methods=["GET", "POST"])
@login_required
@role_required("patient")
@limiter.limit("15 per minute", methods=["POST"])
def book_appointment(doctor_id: int):
    patient = _get_current_patient()
    doctor = (
        Doctor.query.join(User)
        .options(
            joinedload(Doctor.user),
            joinedload(Doctor.specialization),
            joinedload(Doctor.availabilities),
        )
        .filter(Doctor.id == doctor_id, User.is_active.is_(True))
        .first_or_404()
    )

    active_availabilities = [a for a in doctor.availabilities if a.is_active]
    selected_date_str = request.values.get("appointment_date", "").strip() or date.today().isoformat()
    initial_slots = []
    try:
        parsed_date = datetime.strptime(selected_date_str, "%Y-%m-%d").date()
        if parsed_date >= date.today() and doctor.is_available:
            initial_slots = generate_time_slots_for_date(doctor.id, parsed_date)
    except ValueError:
        selected_date_str = date.today().isoformat()

    if request.method == "POST":
        if not doctor.is_available:
            flash("This doctor is currently unavailable for new bookings.", "danger")
            return redirect(url_for("patient.doctors"))

        appt_date_str = request.form.get("appointment_date", "").strip()
        appt_time_str = request.form.get("appointment_time", "").strip()
        reason = request.form.get("reason", "").strip()

        # Basic input validation
        if not appt_date_str or not appt_time_str:
            flash("Please select both an appointment date and an available time slot.", "danger")
            return (
                render_template(
                    "patient/book_appointment.html",
                    doctor=doctor,
                    availabilities=active_availabilities,
                    selected_date=appt_date_str or date.today().isoformat(),
                    initial_slots=initial_slots,
                    reason=reason,
                ),
                400,
            )

        try:
            appt_date = datetime.strptime(appt_date_str, "%Y-%m-%d").date()
            appt_time = datetime.strptime(appt_time_str, "%H:%M").time()
        except ValueError:
            flash("Invalid appointment date or time format.", "danger")
            return (
                render_template(
                    "patient/book_appointment.html",
                    doctor=doctor,
                    availabilities=active_availabilities,
                    selected_date=date.today().isoformat(),
                    initial_slots=[],
                    reason=reason,
                ),
                400,
            )

        now = datetime.now()
        if appt_date < now.date():
            flash("You cannot book an appointment in the past.", "danger")
            return (
                render_template(
                    "patient/book_appointment.html",
                    doctor=doctor,
                    availabilities=active_availabilities,
                    selected_date=appt_date_str,
                    initial_slots=initial_slots,
                    reason=reason,
                ),
                400,
            )

        if appt_date == now.date() and datetime.combine(appt_date, appt_time) <= now:
            flash("Selected time slot has already passed. Please choose a future slot.", "danger")
            return (
                render_template(
                    "patient/book_appointment.html",
                    doctor=doctor,
                    availabilities=active_availabilities,
                    selected_date=appt_date_str,
                    initial_slots=initial_slots,
                    reason=reason,
                ),
                400,
            )

        if len(reason) < 5 or len(reason) > 1000:
            flash("Please describe the reason for your visit (5–1000 characters).", "danger")
            return (
                render_template(
                    "patient/book_appointment.html",
                    doctor=doctor,
                    availabilities=active_availabilities,
                    selected_date=appt_date_str,
                    initial_slots=initial_slots,
                    reason=reason,
                ),
                400,
            )

        # Transactional availability verification & booking
        try:
            # Lock the doctor row within the transaction to serialize concurrent bookings
            locked_doctor = (
                db.session.query(Doctor)
                .filter(Doctor.id == doctor.id)
                .with_for_update()
                .first()
            )
            if not locked_doctor or not locked_doctor.is_available:
                db.session.rollback()
                flash("Doctor is currently unavailable for booking.", "danger")
                return redirect(url_for("patient.doctors"))

            # Verify slot belongs to doctor's active schedule and is not already booked
            valid_slots = generate_time_slots_for_date(doctor.id, appt_date)
            matching_slot = next((s for s in valid_slots if s["time"] == appt_time_str), None)
            if not matching_slot:
                db.session.rollback()
                flash("The selected time slot is outside the doctor's consultation hours.", "danger")
                return (
                    render_template(
                        "patient/book_appointment.html",
                        doctor=doctor,
                        availabilities=active_availabilities,
                        selected_date=appt_date_str,
                        initial_slots=valid_slots,
                        reason=reason,
                    ),
                    400,
                )

            existing_doctor_slot = Appointment.query.filter(
                Appointment.doctor_id == doctor.id,
                Appointment.appointment_date == appt_date,
                Appointment.appointment_time == appt_time,
                Appointment.status.in_(Appointment.ACTIVE_SLOT_STATUSES),
            ).first()

            if existing_doctor_slot:
                db.session.rollback()
                flash(
                    "Sorry, that time slot was just booked by another patient. Please pick another slot.",
                    "warning",
                )
                return (
                    render_template(
                        "patient/book_appointment.html",
                        doctor=doctor,
                        availabilities=active_availabilities,
                        selected_date=appt_date_str,
                        initial_slots=generate_time_slots_for_date(doctor.id, appt_date),
                        reason=reason,
                    ),
                    409,
                )

            existing_patient_slot = Appointment.query.filter(
                Appointment.patient_id == patient.id,
                Appointment.appointment_date == appt_date,
                Appointment.appointment_time == appt_time,
                Appointment.status.in_(Appointment.ACTIVE_SLOT_STATUSES),
            ).first()

            if existing_patient_slot:
                db.session.rollback()
                flash(
                    "You already have another active appointment scheduled at that exact date and time.",
                    "warning",
                )
                return (
                    render_template(
                        "patient/book_appointment.html",
                        doctor=doctor,
                        availabilities=active_availabilities,
                        selected_date=appt_date_str,
                        initial_slots=valid_slots,
                        reason=reason,
                    ),
                    409,
                )

            new_appointment = Appointment(
                appointment_code=generate_appointment_code(),
                patient_id=patient.id,
                doctor_id=doctor.id,
                appointment_date=appt_date,
                appointment_time=appt_time,
                reason=reason,
                status=Appointment.STATUS_PENDING,
            )
            db.session.add(new_appointment)
            db.session.commit()
        except Exception:
            db.session.rollback()
            flash("An error occurred while booking your appointment. Please try again.", "danger")
            return (
                render_template(
                    "patient/book_appointment.html",
                    doctor=doctor,
                    availabilities=active_availabilities,
                    selected_date=appt_date_str,
                    initial_slots=initial_slots,
                    reason=reason,
                ),
                500,
            )

        send_appointment_notification(new_appointment, "booked")
        flash(
            f"Appointment {new_appointment.appointment_code} booked successfully and is pending doctor confirmation.",
            "success",
        )
        return redirect(url_for("patient.appointments"))

    return render_template(
        "patient/book_appointment.html",
        doctor=doctor,
        availabilities=active_availabilities,
        selected_date=selected_date_str,
        initial_slots=initial_slots,
        reason="",
    )


@patient_bp.route("/appointments")
@login_required
@role_required("patient")
def appointments():
    patient = _get_current_patient()
    status_filter = request.args.get("status", "all").strip()
    page = request.args.get("page", 1, type=int)

    query = (
        Appointment.query.options(
            joinedload(Appointment.doctor).joinedload(Doctor.user),
            joinedload(Appointment.doctor).joinedload(Doctor.specialization),
        )
        .filter_by(patient_id=patient.id)
    )

    if status_filter == "upcoming":
        query = query.filter(
            Appointment.appointment_date >= date.today(),
            Appointment.status.in_([Appointment.STATUS_PENDING, Appointment.STATUS_CONFIRMED]),
        )
    elif status_filter in (
        Appointment.STATUS_PENDING,
        Appointment.STATUS_CONFIRMED,
        Appointment.STATUS_COMPLETED,
        Appointment.STATUS_CANCELLED,
        Appointment.STATUS_REJECTED,
    ):
        query = query.filter(Appointment.status == status_filter)

    pagination = query.order_by(
        Appointment.appointment_date.desc(), Appointment.appointment_time.desc()
    ).paginate(page=page, per_page=current_app.config["ITEMS_PER_PAGE"], error_out=False)

    return render_template(
        "patient/appointments.html",
        appointments=pagination.items,
        pagination=pagination,
        status_filter=status_filter,
    )


@patient_bp.route("/appointments/<int:appointment_id>/cancel", methods=["POST"])
@login_required
@role_required("patient")
def cancel_appointment(appointment_id: int):
    patient = _get_current_patient()
    appt = db.session.get(Appointment, appointment_id)
    if not appt:
        flash("Appointment not found.", "danger")
        return redirect(url_for("patient.appointments")), 404

    if appt.patient_id != patient.id:
        flash("You are not authorized to cancel this appointment.", "danger")
        return redirect(url_for("patient.appointments")), 403

    if appt.status == Appointment.STATUS_COMPLETED:
        flash("Completed appointments cannot be cancelled.", "danger")
        return redirect(url_for("patient.appointments")), 400

    if appt.status in (Appointment.STATUS_CANCELLED, Appointment.STATUS_REJECTED):
        flash(f"Appointment is already {appt.status.lower()}.", "info")
        return redirect(url_for("patient.appointments")), 400

    appt.status = Appointment.STATUS_CANCELLED
    db.session.commit()
    send_appointment_notification(appt, "cancelled")

    flash(f"Appointment {appt.appointment_code} has been cancelled.", "success")
    return redirect(url_for("patient.appointments"))


@patient_bp.route("/appointments/<int:appointment_id>/receipt")
@login_required
@role_required("patient")
def appointment_receipt(appointment_id: int):
    patient = _get_current_patient()
    appt = (
        Appointment.query.options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
            joinedload(Appointment.doctor).joinedload(Doctor.specialization),
        )
        .filter_by(id=appointment_id)
        .first_or_404()
    )
    if appt.patient_id != patient.id:
        return render_template("errors/403.html"), 403

    return render_template("patient/receipt.html", appointment=appt)


@patient_bp.route("/profile", methods=["GET", "POST"])
@login_required
@role_required("patient")
def profile():
    patient = _get_current_patient()

    if request.method == "POST":
        full_name = request.form.get("full_name", "").strip()
        phone = request.form.get("phone", "").strip()
        dob_str = request.form.get("date_of_birth", "").strip()
        gender = request.form.get("gender", "").strip()
        address = request.form.get("address", "").strip()
        blood_group = request.form.get("blood_group", "").strip() or None
        emergency_contact = request.form.get("emergency_contact", "").strip() or None

        current_password = request.form.get("current_password", "")
        new_password = request.form.get("new_password", "")
        confirm_password = request.form.get("confirm_password", "")

        errors = []
        if len(full_name) < 2:
            errors.append("Full name must be at least 2 characters.")
        if not is_valid_phone(phone):
            errors.append("Please enter a valid phone number.")
        if gender not in ("Male", "Female", "Other"):
            errors.append("Please select a valid gender.")
        if len(address) < 5:
            errors.append("Please enter a valid residential address.")
        if emergency_contact and not is_valid_phone(emergency_contact):
            errors.append("Emergency contact number format is invalid.")

        dob = patient.date_of_birth
        if dob_str:
            try:
                dob = datetime.strptime(dob_str, "%Y-%m-%d").date()
                if dob >= date.today():
                    errors.append("Date of birth must be in the past.")
            except ValueError:
                errors.append("Invalid date of birth format.")

        if new_password or current_password:
            if not current_user.check_password(current_password):
                errors.append("Current password is incorrect.")
            valid_pw, pw_msg = validate_password_strength(new_password)
            if not valid_pw:
                errors.append(pw_msg)
            if new_password != confirm_password:
                errors.append("New password and confirmation do not match.")

        if errors:
            for err in errors:
                flash(err, "danger")
            return render_template("patient/profile.html", patient=patient), 400

        current_user.full_name = full_name
        current_user.phone = phone
        patient.date_of_birth = dob
        patient.gender = gender
        patient.address = address
        patient.blood_group = blood_group
        patient.emergency_contact = emergency_contact

        if new_password:
            current_user.set_password(new_password)

        db.session.commit()
        flash("Your profile has been updated.", "success")
        return redirect(url_for("patient.profile"))

    return render_template("patient/profile.html", patient=patient)
