from datetime import datetime, date
from flask import Blueprint, flash, redirect, render_template, request, url_for
from flask_login import current_user, login_required, login_user, logout_user
from sqlalchemy.exc import IntegrityError

from extensions import db, limiter
from models import Patient, User
from utils import (
    is_valid_email,
    is_valid_phone,
    redirect_to_role_dashboard,
    validate_password_strength,
)

auth_bp = Blueprint("auth", __name__)


def _is_safe_next_url(target: str | None) -> bool:
    """Allow only relative internal redirect targets to prevent open redirects."""
    if not target:
        return False
    return target.startswith("/") and not target.startswith("//")


@auth_bp.route("/login", methods=["GET", "POST"])
@limiter.limit("10 per minute", methods=["POST"])
def login():
    if current_user.is_authenticated:
        return redirect_to_role_dashboard(current_user.role)

    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        remember = bool(request.form.get("remember"))

        if not email or not password:
            flash("Please enter both email and password.", "danger")
            return render_template("login.html", email=email), 400

        user = User.query.filter_by(email=email).first()
        if not user or not user.check_password(password):
            flash("Invalid email or password. Please try again.", "danger")
            return render_template("login.html", email=email), 401

        if not user.is_active:
            flash(
                "Your account has been deactivated by the administrator. Please contact support.",
                "danger",
            )
            return render_template("login.html", email=email), 403

        login_user(user, remember=remember)
        flash(f"Welcome back, {user.full_name}!", "success")

        next_url = request.args.get("next") or request.form.get("next")
        if _is_safe_next_url(next_url):
            return redirect(next_url)

        return redirect_to_role_dashboard(user.role)

    return render_template("login.html", email="")


@auth_bp.route("/register", methods=["GET", "POST"])
@limiter.limit("5 per minute", methods=["POST"])
def register():
    """Public registration endpoint exclusively for Patients."""
    if current_user.is_authenticated:
        return redirect_to_role_dashboard(current_user.role)

    form_data = {}
    if request.method == "POST":
        full_name = request.form.get("full_name", "").strip()
        email = request.form.get("email", "").strip().lower()
        phone = request.form.get("phone", "").strip()
        dob_str = request.form.get("date_of_birth", "").strip()
        gender = request.form.get("gender", "").strip()
        address = request.form.get("address", "").strip()
        blood_group = request.form.get("blood_group", "").strip() or None
        emergency_contact = request.form.get("emergency_contact", "").strip() or None
        password = request.form.get("password", "")
        confirm_password = request.form.get("confirm_password", "")

        form_data = {
            "full_name": full_name,
            "email": email,
            "phone": phone,
            "date_of_birth": dob_str,
            "gender": gender,
            "address": address,
            "blood_group": blood_group or "",
            "emergency_contact": emergency_contact or "",
        }

        errors = []
        if len(full_name) < 2:
            errors.append("Full name must be at least 2 characters.")
        if not is_valid_email(email):
            errors.append("Please enter a valid email address.")
        if not is_valid_phone(phone):
            errors.append("Please enter a valid phone number (7–20 digits/symbols).")
        if gender not in ("Male", "Female", "Other"):
            errors.append("Please select a valid gender.")
        if len(address) < 5:
            errors.append("Please provide your residential address.")

        dob = None
        if not dob_str:
            errors.append("Date of birth is required.")
        else:
            try:
                dob = datetime.strptime(dob_str, "%Y-%m-%d").date()
                if dob >= date.today():
                    errors.append("Date of birth must be in the past.")
                elif dob.year < 1900:
                    errors.append("Please enter a valid date of birth.")
            except ValueError:
                errors.append("Invalid date of birth format.")

        if emergency_contact and not is_valid_phone(emergency_contact):
            errors.append("Emergency contact number format is invalid.")

        valid_pw, pw_msg = validate_password_strength(password)
        if not valid_pw:
            errors.append(pw_msg)
        if password != confirm_password:
            errors.append("Passwords do not match.")

        if not errors and User.query.filter_by(email=email).first():
            errors.append("An account with this email is already registered.")

        if errors:
            for err in errors:
                flash(err, "danger")
            return render_template("register.html", form_data=form_data), 400

        try:
            user = User(
                full_name=full_name,
                email=email,
                phone=phone,
                role="patient",
                is_active=True,
            )
            user.set_password(password)
            db.session.add(user)
            db.session.flush()

            patient = Patient(
                user_id=user.id,
                date_of_birth=dob,
                gender=gender,
                address=address,
                blood_group=blood_group,
                emergency_contact=emergency_contact,
            )
            db.session.add(patient)
            db.session.commit()
        except IntegrityError:
            db.session.rollback()
            flash("An account with this email already exists.", "danger")
            return render_template("register.html", form_data=form_data), 400
        except Exception:
            db.session.rollback()
            flash("Unable to complete registration right now. Please try again.", "danger")
            return render_template("register.html", form_data=form_data), 500

        flash("Registration successful! Please sign in with your credentials.", "success")
        return redirect(url_for("auth.login"))

    return render_template("register.html", form_data=form_data)


@auth_bp.route("/logout", methods=["GET", "POST"])
@login_required
def logout():
    logout_user()
    flash("You have been logged out securely.", "info")
    return redirect(url_for("auth.login"))
