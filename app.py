import os
from datetime import date, datetime
import click
from flask import Flask, jsonify, render_template, request, redirect, url_for, flash
from flask_wtf.csrf import CSRFError
from sqlalchemy import text
from sqlalchemy.orm import joinedload
from werkzeug.middleware.proxy_fix import ProxyFix

from config import Config, config_map
from extensions import db, migrate, login_manager, csrf, mail, limiter
from models import User, Specialization, Patient, Doctor, DoctorAvailability, Appointment
from seed import create_admin_account, seed_sample_data
from utils import generate_time_slots_for_date


def create_app(config_name: str | None = None) -> Flask:
    """Application factory for the Hospital Appointment Management System."""
    if config_name is None:
        default_env = "production" if os.environ.get("VERCEL") else "default"
        config_name = os.environ.get("FLASK_ENV", default_env)

    app = Flask(__name__)
    cfg = config_map.get(config_name, config_map["default"])
    app.config.from_object(cfg)

    # Guard against deploying to production with the development fallback secret
    if (
        config_name == "production"
        and app.config.get("SECRET_KEY") == Config.DEV_FALLBACK_KEY
    ):
        raise RuntimeError(
            "SECRET_KEY environment variable must be set to a strong random value in production."
        )

    if app.config.get("PROXY_FIX"):
        app.wsgi_app = ProxyFix(
            app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1
        )

    try:
        os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    except OSError:
        # Serverless environments (e.g., Vercel) have a read-only code directory
        app.config["UPLOAD_FOLDER"] = "/tmp/doctors"
        os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    # Initialize Flask extensions
    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)
    csrf.init_app(app)
    mail.init_app(app)
    limiter.init_app(app)

    # Register blueprints
    from routes.auth import auth_bp
    from routes.patient import patient_bp
    from routes.doctor import doctor_bp
    from routes.admin import admin_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(patient_bp)
    app.register_blueprint(doctor_bp)
    app.register_blueprint(admin_bp)

    # Optional serverless auto-initialization when AUTO_INIT_DB=true (e.g., Vercel)
    if os.environ.get("AUTO_INIT_DB", "false").lower() == "true":
        with app.app_context():
            try:
                from seed import SAMPLE_SPECIALIZATIONS

                db.create_all()
                if Specialization.query.count() == 0:
                    for name, desc, icon in SAMPLE_SPECIALIZATIONS:
                        db.session.add(
                            Specialization(
                                name=name, description=desc, icon_class=icon, is_active=True
                            )
                        )
                    db.session.commit()
                admin_email = os.environ.get("ADMIN_EMAIL")
                admin_password = os.environ.get("ADMIN_PASSWORD")
                if admin_email and admin_password:
                    create_admin_account(
                        email=admin_email,
                        password=admin_password,
                        full_name=os.environ.get("ADMIN_NAME", "System Administrator"),
                    )
                if os.environ.get("SEED_DEMO_DATA", "false").lower() == "true":
                    seed_sample_data()
            except Exception as exc:
                app.logger.warning("AUTO_INIT_DB skipped/deferred: %s", exc)

    # Global template context
    @app.context_processor
    def inject_hospital_context():
        return {
            "hospital_name": app.config.get("HOSPITAL_NAME", "MediCare Plus Hospital"),
            "hospital_email": app.config.get("HOSPITAL_EMAIL", "care@medicarehospital.local"),
            "hospital_phone": app.config.get("HOSPITAL_PHONE", "+91 80 4123 9000"),
            "hospital_address": app.config.get(
                "HOSPITAL_ADDRESS", "100 Health Avenue, Tech Park Road, Bengaluru 560001"
            ),
            "current_year": datetime.now().year,
            "today_iso": date.today().isoformat(),
        }

    # Public routes
    @app.route("/")
    def index():
        specializations = (
            Specialization.query.filter_by(is_active=True)
            .order_by(Specialization.name.asc())
            .all()
        )
        doctors = (
            Doctor.query.join(User)
            .options(joinedload(Doctor.user), joinedload(Doctor.specialization))
            .filter(User.is_active.is_(True), Doctor.is_available.is_(True))
            .order_by(Doctor.experience_years.desc())
            .limit(6)
            .all()
        )
        stats = {
            "doctors_count": Doctor.query.join(User).filter(User.is_active.is_(True)).count(),
            "specializations_count": len(specializations),
            "patients_count": Patient.query.count(),
            "completed_appointments": Appointment.query.filter_by(
                status=Appointment.STATUS_COMPLETED
            ).count(),
        }
        # Clearly identified fictional sample testimonials for homepage UI demonstration
        sample_testimonials = [
            {
                "name": "Aarav Patel",
                "tag": "Cardiology Patient (Sample Testimonial)",
                "quote": (
                    "Booking my consultation took under two minutes. I could see exact open "
                    "time slots and received instant confirmation updates."
                ),
                "rating": 5,
            },
            {
                "name": "Sneha Iyer",
                "tag": "Pediatrics Parent (Sample Testimonial)",
                "quote": (
                    "The doctor availability view made scheduling around work effortless, and "
                    "having downloadable appointment receipts keeps our records organized."
                ),
                "rating": 5,
            },
            {
                "name": "Karthik Menon",
                "tag": "General Medicine Patient (Sample Testimonial)",
                "quote": (
                    "Clean interface, zero waiting-room confusion, and clear status tracking "
                    "from Pending to Completed."
                ),
                "rating": 5,
            },
        ]
        return render_template(
            "index.html",
            specializations=specializations,
            doctors=doctors,
            stats=stats,
            testimonials=sample_testimonials,
        )

    @app.route("/doctors")
    def doctors_directory():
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
            like_pattern = f"%{q}%"
            query = query.filter(
                db.or_(
                    User.full_name.ilike(like_pattern),
                    Specialization.name.ilike(like_pattern),
                    Doctor.qualification.ilike(like_pattern),
                )
            )
        if spec_id:
            query = query.filter(Doctor.specialization_id == spec_id)

        pagination = query.order_by(Doctor.is_available.desc(), User.full_name.asc()).paginate(
            page=page, per_page=app.config["ITEMS_PER_PAGE"], error_out=False
        )
        specializations = (
            Specialization.query.filter_by(is_active=True)
            .order_by(Specialization.name.asc())
            .all()
        )
        return render_template(
            "doctors.html",
            doctors=pagination.items,
            pagination=pagination,
            specializations=specializations,
            q=q,
            selected_spec_id=spec_id,
        )

    @app.route("/doctors/<int:doctor_id>")
    def doctor_profile(doctor_id: int):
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
        active_availabilities = [
            a for a in doctor.availabilities if a.is_active
        ]
        return render_template(
            "doctor_detail.html",
            doctor=doctor,
            availabilities=active_availabilities,
        )

    @app.route("/api/doctors/<int:doctor_id>/slots")
    def doctor_slots_api(doctor_id: int):
        date_str = request.args.get("date", "").strip()
        if not date_str:
            return jsonify({"error": "Date parameter (YYYY-MM-DD) is required.", "slots": []}), 400

        try:
            target_date = datetime.strptime(date_str, "%Y-%m-%d").date()
        except ValueError:
            return jsonify({"error": "Invalid date format. Use YYYY-MM-DD.", "slots": []}), 400

        doctor = (
            Doctor.query.join(User)
            .filter(Doctor.id == doctor_id, User.is_active.is_(True))
            .first()
        )
        if not doctor:
            return jsonify({"error": "Doctor not found.", "slots": []}), 404
        if not doctor.is_available:
            return jsonify(
                {
                    "doctor_id": doctor.id,
                    "date": date_str,
                    "is_doctor_available": False,
                    "message": "This doctor is currently not accepting new appointments.",
                    "slots": [],
                }
            )

        if target_date < date.today():
            return jsonify(
                {
                    "doctor_id": doctor.id,
                    "date": date_str,
                    "is_doctor_available": True,
                    "message": "Cannot view or book slots in the past.",
                    "slots": [],
                }
            )

        slots = generate_time_slots_for_date(doctor.id, target_date)
        day_name = target_date.strftime("%A")
        message = "" if slots else f"Dr. {doctor.user.full_name} has no consultation hours on {day_name}."
        return jsonify(
            {
                "doctor_id": doctor.id,
                "date": date_str,
                "day_name": day_name,
                "is_doctor_available": True,
                "message": message,
                "slots": slots,
            }
        )

    # Health check endpoint for cloud load balancers & uptime monitors
    @app.route("/health")
    @limiter.exempt
    def health_check():
        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({"status": "ok", "database": "connected"}), 200
        except Exception:
            return jsonify({"status": "error", "database": "unavailable"}), 503

    # Error Handlers
    @app.errorhandler(403)
    def forbidden_error(error):
        return render_template("errors/403.html"), 403

    @app.errorhandler(404)
    def not_found_error(error):
        return render_template("errors/404.html"), 404

    @app.errorhandler(429)
    def rate_limit_error(error):
        return render_template("errors/429.html"), 429

    @app.errorhandler(500)
    def internal_error(error):
        db.session.rollback()
        return render_template("errors/500.html"), 500

    @app.errorhandler(CSRFError)
    def handle_csrf_error(error):
        flash("Your security token expired or was invalid. Please try submitting again.", "warning")
        return redirect(request.referrer or url_for("index"))

    # CLI Commands
    @app.cli.command("init-db")
    def init_db_command():
        """Create all database tables defined in SQLAlchemy models."""
        db.create_all()
        click.echo("Database tables created successfully.")

    @app.cli.command("seed-db")
    def seed_db_command():
        """Create tables and populate fictional sample data for demonstration."""
        db.create_all()
        seed_sample_data()
        click.echo("Database initialized and fictional sample data seeded successfully.")

    @app.cli.command("bootstrap-prod")
    def bootstrap_prod_command():
        """
        Idempotent production bootstrap: ensures schema exists, initializes default
        medical specializations if empty, and provisions the initial administrator
        from ADMIN_EMAIL / ADMIN_PASSWORD without seeding fictional patients unless
        SEED_DEMO_DATA=true.
        """
        from seed import SAMPLE_SPECIALIZATIONS

        db.create_all()
        if Specialization.query.count() == 0:
            for name, desc, icon in SAMPLE_SPECIALIZATIONS:
                db.session.add(
                    Specialization(
                        name=name, description=desc, icon_class=icon, is_active=True
                    )
                )
            db.session.commit()
            click.echo("Default medical specializations initialized.")

        admin_email = os.environ.get("ADMIN_EMAIL")
        admin_password = os.environ.get("ADMIN_PASSWORD")
        admin_name = os.environ.get("ADMIN_NAME", "System Administrator")
        if admin_email and admin_password:
            user, created = create_admin_account(
                email=admin_email, password=admin_password, full_name=admin_name
            )
            state = "created" if created else "already exists"
            click.echo(f"Admin {user.email} {state}.")
        else:
            click.echo("ADMIN_EMAIL / ADMIN_PASSWORD not set; skipped admin creation.")

        if os.environ.get("SEED_DEMO_DATA", "false").lower() == "true":
            seed_sample_data()
            click.echo("Sample demo data seeded (SEED_DEMO_DATA=true).")

    @app.cli.command("create-admin")
    @click.option("--email", prompt="Admin Email", help="Administrator login email")
    @click.option("--name", prompt="Full Name", default="System Administrator", help="Administrator full name")
    @click.option(
        "--password",
        prompt=True,
        hide_input=True,
        confirmation_prompt=True,
        help="Administrator password (min 8 chars, letters + numbers)",
    )
    @click.option("--phone", default="+91 80000 00001", help="Contact phone number")
    def create_admin_command(email, name, password, phone):
        """Securely create an administrator account via CLI (not public registration)."""
        from utils import is_valid_email, validate_password_strength

        if not is_valid_email(email):
            raise click.ClickException("Invalid email address format.")
        valid_pw, pw_msg = validate_password_strength(password)
        if not valid_pw:
            raise click.ClickException(pw_msg)

        db.create_all()
        user, created = create_admin_account(email=email, password=password, full_name=name, phone=phone)
        if created:
            click.echo(f"Admin account created successfully for {user.email}.")
        else:
            click.echo(f"An account with email {user.email} already exists (role={user.role}).")

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)
