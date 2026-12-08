from routes.auth import auth_bp
from routes.patient import patient_bp
from routes.doctor import doctor_bp
from routes.admin import admin_bp

__all__ = ["auth_bp", "patient_bp", "doctor_bp", "admin_bp"]
