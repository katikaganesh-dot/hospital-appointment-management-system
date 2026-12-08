import csv
import io
from datetime import date, datetime, time, timedelta
from flask import (
    Blueprint,
    Response,
    current_app,
    flash,
    redirect,
    render_template,
    request,
    url_for,
)
from flask_login import login_required
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload

from extensions import db
from models import (
    Appointment,
    Doctor,
    DoctorAvailability,
    Patient,
    Specialization,
    User,
)
from utils import (
    is_valid_email,
    is_valid_phone,
    role_required,
    save_doctor_photo,
    send_appointment_notification,
    validate_password_strength,
)

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")


@admin_bp.route("/dashboard")
@login_required
@role_required("admin")
def dashboard():
    total_patients = Patient.query.count()
    total_doctors = Doctor.query.count()
    active_doctors = Doctor.query.join(User).filter(User.is_active.is_(True)).count()
    total_appointments = Appointment.query.count()
    pending_appointments = Appointment.query.filter_by(
        status=Appointment.STATUS_PENDING
    ).count()
    confirmed_appointments = Appointment.query.filter_by(
        status=Appointment.STATUS_CONFIRMED
    ).count()
    completed_appointments = Appointment.query.filter_by(
        status=Appointment.STATUS_COMPLETED
    ).count()

    # Status distribution for Chart.js
    status_rows = (
        db.session.query(Appointment.status, func.count(Appointment.id))
        .group_by(Appointment.status)
        .all()
    )
    status_map = {status: count for status, count in status_rows}
    status_chart = {
        "Pending": status_map.get(Appointment.STATUS_PENDING, 0),
        "Confirmed": status_map.get(Appointment.STATUS_CONFIRMED, 0),
        "Completed": status_map.get(Appointment.STATUS_COMPLETED, 0),
        "Cancelled": status_map.get(Appointment.STATUS_CANCELLED, 0),
        "Rejected": status_map.get(Appointment.STATUS_REJECTED, 0),
    }

    # Appointments by Specialization for Chart.js
    spec_rows = (
        db.session.query(Specialization.name, func.count(Appointment.id))
        .outerjoin(Doctor, Doctor.specialization_id == Specialization.id)
        .outerjoin(Appointment, Appointment.doctor_id == Doctor.id)
        .group_by(Specialization.id, Specialization.name)
        .order_by(Specialization.name.asc())
        .all()
    )
    spec_labels = [row[0] for row in spec_rows]
    spec_counts = [row[1] for row in spec_rows]

    recent_appointments = (
        Appointment.query.options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
            joinedload(Appointment.doctor).joinedload(Doctor.specialization),
        )
        .order_by(Appointment.booking_date.desc())
        .limit(8)
        .all()
    )

    stats = {
        "total_patients": total_patients,
        "total_doctors": total_doctors,
        "active_doctors": active_doctors,
        "total_appointments": total_appointments,
        "pending_appointments": pending_appointments,
        "confirmed_appointments": confirmed_appointments,
        "completed_appointments": completed_appointments,
        "specializations_count": Specialization.query.filter_by(is_active=True).count(),
    }

    return render_template(
        "admin/dashboard.html",
        stats=stats,
        status_chart=status_chart,
        spec_labels=spec_labels,
        spec_counts=spec_counts,
        recent_appointments=recent_appointments,
    )


@admin_bp.route("/doctors")
@login_required
@role_required("admin")
def doctors():
    q = request.args.get("q", "").strip()
    spec_id = request.args.get("specialization_id", type=int)
    page = request.args.get("page", 1, type=int)

    query = (
        Doctor.query.join(User)
        .join(Specialization)
        .options(joinedload(Doctor.user), joinedload(Doctor.specialization))
    )
    if q:
        pattern = f"%{q}%"
        query = query.filter(
            db.or_(
                User.full_name.ilike(pattern),
                User.email.ilike(pattern),
                Specialization.name.ilike(pattern),
            )
        )
    if spec_id:
        query = query.filter(Doctor.specialization_id == spec_id)

    pagination = query.order_by(User.created_at.desc()).paginate(
        page=page, per_page=current_app.config["ITEMS_PER_PAGE"], error_out=False
    )
    specializations = Specialization.query.order_by(Specialization.name.asc()).all()

    return render_template(
        "admin/doctors.html",
        doctors=pagination.items,
        pagination=pagination,
        specializations=specializations,
        q=q,
        selected_spec_id=spec_id,
    )


@admin_bp.route("/doctors/add", methods=["GET", "POST"])
@login_required
@role_required("admin")
def add_doctor():
    specializations = (
        Specialization.query.filter_by(is_active=True)
        .order_by(Specialization.name.asc())
        .all()
    )
    form_data = {}

    if request.method == "POST":
        full_name = request.form.get("full_name", "").strip()
        email = request.form.get("email", "").strip().lower()
        phone = request.form.get("phone", "").strip()
        password = request.form.get("password", "")
        specialization_id = request.form.get("specialization_id", type=int)
        qualification = request.form.get("qualification", "").strip()
        experience_years = request.form.get("experience_years", type=int)
        consultation_fee = request.form.get("consultation_fee", type=float)
        bio = request.form.get("bio", "").strip() or None
        is_available = bool(request.form.get("is_available"))

        form_data = {
            "full_name": full_name,
            "email": email,
            "phone": phone,
            "specialization_id": specialization_id,
            "qualification": qualification,
            "experience_years": experience_years if experience_years is not None else 0,
            "consultation_fee": consultation_fee if consultation_fee is not None else 500,
            "bio": bio or "",
            "is_available": is_available,
        }

        errors = []
        if len(full_name) < 2:
            errors.append("Doctor full name is required.")
        if not is_valid_email(email):
            errors.append("Please enter a valid email address.")
        if not is_valid_phone(phone):
            errors.append("Please enter a valid phone number.")
        valid_pw, pw_msg = validate_password_strength(password)
        if not valid_pw:
            errors.append(pw_msg)
        if not specialization_id or not db.session.get(Specialization, specialization_id):
            errors.append("Please select a valid specialization.")
        if len(qualification) < 2:
            errors.append("Qualification is required.")
        if experience_years is None or experience_years < 0:
            errors.append("Experience years must be 0 or greater.")
        if consultation_fee is None or consultation_fee < 0:
            errors.append("Consultation fee must be 0 or greater.")
        if not errors and User.query.filter_by(email=email).first():
            errors.append("A user with this email already exists.")

        saved_photo = "default-doctor.svg"
        photo_file = request.files.get("profile_photo")
        if photo_file and photo_file.filename:
            try:
                saved_photo = save_doctor_photo(photo_file)
            except ValueError as exc:
                errors.append(str(exc))

        if errors:
            for err in errors:
                flash(err, "danger")
            return (
                render_template(
                    "admin/doctor_form.html",
                    specializations=specializations,
                    doctor=None,
                    form_data=form_data,
                ),
                400,
            )

        try:
            user = User(
                full_name=full_name,
                email=email,
                phone=phone,
                role="doctor",
                is_active=True,
            )
            user.set_password(password)
            db.session.add(user)
            db.session.flush()

            doctor = Doctor(
                user_id=user.id,
                specialization_id=specialization_id,
                qualification=qualification,
                experience_years=experience_years,
                consultation_fee=consultation_fee,
                profile_photo=saved_photo,
                bio=bio,
                is_available=is_available,
            )
            db.session.add(doctor)
            db.session.flush()

            # Initialize default Mon-Fri 09:00-17:00 schedule so new doctors are immediately bookable
            for day_idx in range(5):
                db.session.add(
                    DoctorAvailability(
                        doctor_id=doctor.id,
                        day_of_week=day_idx,
                        start_time=time(9, 0),
                        end_time=time(17, 0),
                        slot_duration_minutes=30,
                        is_active=True,
                    )
                )

            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            flash("Email already exists.", "danger")
            return (
                render_template(
                    "admin/doctor_form.html",
                    specializations=specializations,
                    doctor=None,
                    form_data=form_data,
                ),
                400,
            )

        flash(f"Dr. {full_name} added successfully.", "success")
        return redirect(url_for("admin.doctors"))

    return render_template(
        "admin/doctor_form.html",
        specializations=specializations,
        doctor=None,
        form_data=form_data,
    )


@admin_bp.route("/doctors/<int:doctor_id>/edit", methods=["GET", "POST"])
@login_required
@role_required("admin")
def edit_doctor(doctor_id: int):
    doctor = (
        Doctor.query.options(joinedload(Doctor.user))
        .filter_by(id=doctor_id)
        .first_or_404()
    )
    specializations = Specialization.query.order_by(Specialization.name.asc()).all()

    if request.method == "POST":
        full_name = request.form.get("full_name", "").strip()
        email = request.form.get("email", "").strip().lower()
        phone = request.form.get("phone", "").strip()
        specialization_id = request.form.get("specialization_id", type=int)
        qualification = request.form.get("qualification", "").strip()
        experience_years = request.form.get("experience_years", type=int)
        consultation_fee = request.form.get("consultation_fee", type=float)
        bio = request.form.get("bio", "").strip() or None
        is_available = bool(request.form.get("is_available"))
        is_active = bool(request.form.get("is_active"))
        new_password = request.form.get("password", "")

        errors = []
        if len(full_name) < 2:
            errors.append("Doctor full name is required.")
        if not is_valid_email(email):
            errors.append("Valid email is required.")
        if not is_valid_phone(phone):
            errors.append("Valid phone number is required.")
        if not specialization_id or not db.session.get(Specialization, specialization_id):
            errors.append("Valid specialization is required.")
        if len(qualification) < 2:
            errors.append("Qualification is required.")
        if experience_years is None or experience_years < 0:
            errors.append("Experience years must be 0 or greater.")
        if consultation_fee is None or consultation_fee < 0:
            errors.append("Consultation fee must be 0 or greater.")

        existing_email_user = User.query.filter(
            User.email == email, User.id != doctor.user_id
        ).first()
        if existing_email_user:
            errors.append("Another account already uses this email.")

        if new_password:
            valid_pw, pw_msg = validate_password_strength(new_password)
            if not valid_pw:
                errors.append(pw_msg)

        saved_photo = None
        photo_file = request.files.get("profile_photo")
        if photo_file and photo_file.filename:
            try:
                saved_photo = save_doctor_photo(photo_file)
            except ValueError as exc:
                errors.append(str(exc))

        if errors:
            for err in errors:
                flash(err, "danger")
            return (
                render_template(
                    "admin/doctor_form.html",
                    specializations=specializations,
                    doctor=doctor,
                    form_data={},
                ),
                400,
            )

        doctor.user.full_name = full_name
        doctor.user.email = email
        doctor.user.phone = phone
        doctor.user.is_active = is_active
        doctor.specialization_id = specialization_id
        doctor.qualification = qualification
        doctor.experience_years = experience_years
        doctor.consultation_fee = consultation_fee
        doctor.bio = bio
        doctor.is_available = is_available
        if saved_photo:
            doctor.profile_photo = saved_photo
        if new_password:
            doctor.user.set_password(new_password)

        db.session.commit()
        flash(f"Dr. {full_name}'s profile updated successfully.", "success")
        return redirect(url_for("admin.doctors"))

    return render_template(
        "admin/doctor_form.html",
        specializations=specializations,
        doctor=doctor,
        form_data={},
    )


@admin_bp.route("/doctors/<int:doctor_id>/toggle-status", methods=["POST"])
@login_required
@role_required("admin")
def toggle_doctor_status(doctor_id: int):
    doctor = (
        Doctor.query.options(joinedload(Doctor.user))
        .filter_by(id=doctor_id)
        .first_or_404()
    )
    doctor.user.is_active = not doctor.user.is_active
    if not doctor.user.is_active:
        doctor.is_available = False
    db.session.commit()
    state_label = "activated" if doctor.user.is_active else "deactivated"
    flash(f"Dr. {doctor.user.full_name}'s account has been {state_label}.", "success")
    return redirect(url_for("admin.doctors"))


@admin_bp.route("/doctors/<int:doctor_id>/delete", methods=["POST"])
@login_required
@role_required("admin")
def delete_doctor(doctor_id: int):
    doctor = (
        Doctor.query.options(joinedload(Doctor.user))
        .filter_by(id=doctor_id)
        .first_or_404()
    )
    name = doctor.user.full_name
    user = doctor.user
    db.session.delete(user)
    db.session.commit()
    flash(f"Dr. {name} and associated records have been removed.", "success")
    return redirect(url_for("admin.doctors"))


@admin_bp.route("/patients")
@login_required
@role_required("admin")
def patients():
    q = request.args.get("q", "").strip()
    page = request.args.get("page", 1, type=int)

    query = Patient.query.join(User).options(joinedload(Patient.user))
    if q:
        pattern = f"%{q}%"
        query = query.filter(
            db.or_(
                User.full_name.ilike(pattern),
                User.email.ilike(pattern),
                User.phone.ilike(pattern),
            )
        )

    pagination = query.order_by(User.created_at.desc()).paginate(
        page=page, per_page=current_app.config["ITEMS_PER_PAGE"], error_out=False
    )

    # Count appointments per patient on current page
    patient_ids = [p.id for p in pagination.items]
    appt_counts = {}
    if patient_ids:
        rows = (
            db.session.query(Appointment.patient_id, func.count(Appointment.id))
            .filter(Appointment.patient_id.in_(patient_ids))
            .group_by(Appointment.patient_id)
            .all()
        )
        appt_counts = {pid: cnt for pid, cnt in rows}

    return render_template(
        "admin/patients.html",
        patients=pagination.items,
        pagination=pagination,
        appt_counts=appt_counts,
        q=q,
    )


@admin_bp.route("/patients/<int:patient_id>")
@login_required
@role_required("admin")
def patient_detail(patient_id: int):
    patient = (
        Patient.query.options(joinedload(Patient.user))
        .filter_by(id=patient_id)
        .first_or_404()
    )
    appointments = (
        Appointment.query.options(
            joinedload(Appointment.doctor).joinedload(Doctor.user),
            joinedload(Appointment.doctor).joinedload(Doctor.specialization),
        )
        .filter_by(patient_id=patient.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )
    return render_template(
        "admin/patient_detail.html", patient=patient, appointments=appointments
    )


@admin_bp.route("/patients/<int:patient_id>/toggle-status", methods=["POST"])
@login_required
@role_required("admin")
def toggle_patient_status(patient_id: int):
    patient = (
        Patient.query.options(joinedload(Patient.user))
        .filter_by(id=patient_id)
        .first_or_404()
    )
    patient.user.is_active = not patient.user.is_active
    db.session.commit()
    state_label = "activated" if patient.user.is_active else "deactivated"
    flash(f"Patient {patient.user.full_name} has been {state_label}.", "success")
    return redirect(url_for("admin.patients"))


@admin_bp.route("/appointments")
@login_required
@role_required("admin")
def appointments():
    status_filter = request.args.get("status", "all").strip()
    doctor_id = request.args.get("doctor_id", type=int)
    q = request.args.get("q", "").strip()
    page = request.args.get("page", 1, type=int)

    query = Appointment.query.options(
        joinedload(Appointment.patient).joinedload(Patient.user),
        joinedload(Appointment.doctor).joinedload(Doctor.user),
        joinedload(Appointment.doctor).joinedload(Doctor.specialization),
    )

    if status_filter in (
        Appointment.STATUS_PENDING,
        Appointment.STATUS_CONFIRMED,
        Appointment.STATUS_COMPLETED,
        Appointment.STATUS_CANCELLED,
        Appointment.STATUS_REJECTED,
    ):
        query = query.filter(Appointment.status == status_filter)

    if doctor_id:
        query = query.filter(Appointment.doctor_id == doctor_id)

    if q:
        pattern = f"%{q}%"
        matching_user_ids = [
            u.id for u in User.query.filter(User.full_name.ilike(pattern)).all()
        ]
        matching_patient_ids = [
            p.id
            for p in Patient.query.filter(Patient.user_id.in_(matching_user_ids)).all()
        ] if matching_user_ids else []
        matching_doctor_ids = [
            d.id
            for d in Doctor.query.filter(Doctor.user_id.in_(matching_user_ids)).all()
        ] if matching_user_ids else []
        query = query.filter(
            db.or_(
                Appointment.appointment_code.ilike(pattern),
                Appointment.patient_id.in_(matching_patient_ids or [-1]),
                Appointment.doctor_id.in_(matching_doctor_ids or [-1]),
            )
        )

    pagination = query.order_by(
        Appointment.appointment_date.desc(), Appointment.appointment_time.desc()
    ).paginate(page=page, per_page=current_app.config["ITEMS_PER_PAGE"], error_out=False)

    doctors_list = (
        Doctor.query.join(User)
        .options(joinedload(Doctor.user))
        .order_by(User.full_name.asc())
        .all()
    )

    return render_template(
        "admin/appointments.html",
        appointments=pagination.items,
        pagination=pagination,
        doctors=doctors_list,
        status_filter=status_filter,
        selected_doctor_id=doctor_id,
        q=q,
    )


@admin_bp.route("/appointments/<int:appointment_id>/status", methods=["POST"])
@login_required
@role_required("admin")
def update_appointment_status(appointment_id: int):
    appt = db.session.get(Appointment, appointment_id)
    if not appt:
        flash("Appointment not found.", "danger")
        return redirect(url_for("admin.appointments")), 404

    new_status = request.form.get("status", "").strip()
    valid_statuses = (
        Appointment.STATUS_PENDING,
        Appointment.STATUS_CONFIRMED,
        Appointment.STATUS_REJECTED,
        Appointment.STATUS_CANCELLED,
        Appointment.STATUS_COMPLETED,
    )
    if new_status not in valid_statuses:
        flash("Invalid appointment status.", "danger")
        return redirect(url_for("admin.appointments")), 400

    appt.status = new_status
    notes = request.form.get("doctor_notes", "").strip()
    if notes:
        appt.doctor_notes = notes
    db.session.commit()

    send_appointment_notification(appt, new_status.lower())
    flash(f"Appointment {appt.appointment_code} updated to {new_status}.", "success")
    return redirect(request.referrer or url_for("admin.appointments"))


@admin_bp.route("/specializations", methods=["GET", "POST"])
@login_required
@role_required("admin")
def specializations():
    if request.method == "POST":
        action = request.form.get("action", "create")
        if action == "create":
            name = request.form.get("name", "").strip()
            description = request.form.get("description", "").strip() or None
            icon_class = request.form.get("icon_class", "bi-heart-pulse").strip()

            if len(name) < 2:
                flash("Specialization name must be at least 2 characters.", "danger")
                return redirect(url_for("admin.specializations")), 400
            if Specialization.query.filter(func.lower(Specialization.name) == name.lower()).first():
                flash("A specialization with that name already exists.", "warning")
                return redirect(url_for("admin.specializations")), 400

            db.session.add(
                Specialization(
                    name=name,
                    description=description,
                    icon_class=icon_class,
                    is_active=True,
                )
            )
            db.session.commit()
            flash(f"Specialization '{name}' created.", "success")
            return redirect(url_for("admin.specializations"))

        if action == "toggle":
            spec_id = request.form.get("spec_id", type=int)
            spec = db.session.get(Specialization, spec_id)
            if spec:
                spec.is_active = not spec.is_active
                db.session.commit()
                flash(f"Specialization '{spec.name}' updated.", "success")
            return redirect(url_for("admin.specializations"))

    all_specs = Specialization.query.order_by(Specialization.name.asc()).all()
    doctor_counts = dict(
        db.session.query(Doctor.specialization_id, func.count(Doctor.id))
        .group_by(Doctor.specialization_id)
        .all()
    )
    return render_template(
        "admin/specializations.html",
        specializations=all_specs,
        doctor_counts=doctor_counts,
    )


@admin_bp.route("/reports")
@login_required
@role_required("admin")
def reports():
    start_str = request.args.get("start_date", "").strip()
    end_str = request.args.get("end_date", "").strip()

    today = date.today()
    start_date = today - timedelta(days=30)
    end_date = today + timedelta(days=30)

    try:
        if start_str:
            start_date = datetime.strptime(start_str, "%Y-%m-%d").date()
        if end_str:
            end_date = datetime.strptime(end_str, "%Y-%m-%d").date()
    except ValueError:
        flash("Invalid date range supplied; showing default 60-day window.", "warning")

    filtered_appts = (
        Appointment.query.options(
            joinedload(Appointment.doctor).joinedload(Doctor.user),
            joinedload(Appointment.doctor).joinedload(Doctor.specialization),
        )
        .filter(
            Appointment.appointment_date >= start_date,
            Appointment.appointment_date <= end_date,
        )
        .all()
    )

    status_summary = {
        Appointment.STATUS_PENDING: 0,
        Appointment.STATUS_CONFIRMED: 0,
        Appointment.STATUS_COMPLETED: 0,
        Appointment.STATUS_CANCELLED: 0,
        Appointment.STATUS_REJECTED: 0,
    }
    doctor_summary = {}
    estimated_revenue = 0.0

    for appt in filtered_appts:
        status_summary[appt.status] = status_summary.get(appt.status, 0) + 1
        doc_key = appt.doctor_id
        if doc_key not in doctor_summary:
            doctor_summary[doc_key] = {
                "name": appt.doctor.user.full_name,
                "specialization": appt.doctor.specialization.name,
                "fee": float(appt.doctor.consultation_fee),
                "total": 0,
                "completed": 0,
                "confirmed": 0,
                "pending": 0,
            }
        doctor_summary[doc_key]["total"] += 1
        if appt.status == Appointment.STATUS_COMPLETED:
            doctor_summary[doc_key]["completed"] += 1
            estimated_revenue += float(appt.doctor.consultation_fee)
        elif appt.status == Appointment.STATUS_CONFIRMED:
            doctor_summary[doc_key]["confirmed"] += 1
        elif appt.status == Appointment.STATUS_PENDING:
            doctor_summary[doc_key]["pending"] += 1

    return render_template(
        "admin/reports.html",
        start_date=start_date.isoformat(),
        end_date=end_date.isoformat(),
        total_in_range=len(filtered_appts),
        estimated_revenue=estimated_revenue,
        status_summary=status_summary,
        doctor_rows=list(doctor_summary.values()),
    )


@admin_bp.route("/reports/export.csv")
@login_required
@role_required("admin")
def export_reports_csv():
    appts = (
        Appointment.query.options(
            joinedload(Appointment.patient).joinedload(Patient.user),
            joinedload(Appointment.doctor).joinedload(Doctor.user),
            joinedload(Appointment.doctor).joinedload(Doctor.specialization),
        )
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .all()
    )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "Appointment Code",
            "Patient Name",
            "Patient Email",
            "Doctor Name",
            "Specialization",
            "Date",
            "Time",
            "Status",
            "Consultation Fee",
            "Reason",
        ]
    )
    for appt in appts:
        writer.writerow(
            [
                appt.appointment_code,
                appt.patient.user.full_name,
                appt.patient.user.email,
                f"Dr. {appt.doctor.user.full_name}",
                appt.doctor.specialization.name,
                appt.appointment_date.isoformat(),
                appt.appointment_time.strftime("%H:%M"),
                appt.status,
                f"{float(appt.doctor.consultation_fee):.2f}",
                appt.reason,
            ]
        )

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=hospital_appointments_report.csv"},
    )
