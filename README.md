# Hospital Appointment Management System

A full-stack, role-based **Hospital Appointment Management System** built with **Python, Flask, SQLAlchemy, MySQL/PostgreSQL, Bootstrap 5, and Chart.js** for B.Tech Computer Science final-year project demonstration, cloud deployment, and technical interviews.

---

## 1. Problem Statement

Traditional outpatient clinics and small hospitals often rely on manual registers or phone calls to schedule doctor visits. This leads to long waiting times, double-booked time slots, poor visibility into doctor availability, and fragmented patient visit records.

This platform solves those challenges by providing a centralized, role-based web portal where:
- **Patients** can search doctors by specialization, check real-time slot availability, and book or cancel appointments without conflicts.
- **Doctors** can manage weekly consultation schedules, review patient requests, and record consultation notes.
- **Administrators** can manage doctors, patients, departments, and hospital analytics in one place.

---

## 2. Technologies Used

- **Frontend:** HTML5, CSS3, JavaScript (Fetch API), Bootstrap 5, Bootstrap Icons, Chart.js
- **Backend:** Python 3.12, Flask 3.0, Gunicorn, Flask-Login, Flask-WTF (CSRF), Flask-Limiter, Flask-Mail, Werkzeug
- **Database & Migrations:** MySQL / PostgreSQL (`PyMySQL`, `psycopg`), SQLAlchemy ORM, Flask-Migrate (Alembic)
- **Testing & DevOps:** Pytest, Pytest-Flask, Git, GitHub, Render Blueprint (`render.yaml`, `Procfile`)

---

## 3. Key Features

- **Public Website:** Responsive medical theme (white & light-blue), hero section (`"Your Health, Our Priority"`), Services (specializations), Available Doctors directory with search & specialization filters, Why Choose Us, clearly labeled Sample Patient Testimonials, and Contact info.
- **Patient Module:** Secure registration & login, dashboard with status analytics, doctor search & filtering, interactive date & live time-slot picker, transaction-safe appointment booking, cancellation rules, profile updates, and printable/downloadable HTML appointment receipts.
- **Doctor Module:** Secure login, dashboard with today's schedule & pending requests, Accept / Reject / Mark Completed workflow with clinical notes, customizable weekly working days & slot durations (15–60 min), and profile photo upload.
- **Admin Module:** Secure CLI/seed admin provisioning (never exposed to public registration), KPI dashboard with Chart.js analytics, full Doctor CRUD + activate/deactivate, Patient directory & history view, Appointment management, Specialization management, date-range Reports, and CSV export.
- **Security:** Werkzeug password hashing (`PBKDF2`/`scrypt`), Flask-Login session protection, Flask-WTF CSRF protection on all forms, `@role_required` RBAC decorators, ownership/IDOR checks, SQLAlchemy parameterized queries, and `.env` secret management.

---

## 2. Project Architecture

```text
hospital-management-system/
├── app.py                  # Flask application factory, public routes, slot API, CLI commands
├── config.py               # Environment-driven Development, Testing, and Production configs
├── extensions.py           # Shared Flask extensions (db, login_manager, csrf, mail)
├── models.py               # SQLAlchemy ORM models & relationships
├── utils.py                # RBAC decorators, slot generator, validators, file upload, email helper
├── seed.py                 # Idempotent fictional sample data seeder & admin helper
├── schema.sql              # Complete MySQL DDL script for `hospital_management`
├── requirements.txt        # Python dependencies
├── .env.example            # Environment variable template
├── routes/
│   ├── auth.py             # Login, Patient Registration, Logout
│   ├── patient.py          # Patient Dashboard, Doctor Search, Transactional Booking, Cancel, Receipt
│   ├── doctor.py           # Doctor Dashboard, Appointment Actions, Availability Schedule, Profile
│   └── admin.py            # Admin Dashboard, Doctor/Patient/Specialization/Appointment Mgmt, Reports
├── templates/              # Modular Jinja2 + Bootstrap 5 templates
├── static/                 # Custom medical CSS, slot-picker JS, default doctor SVG
└── tests/                  # Pytest automated test suite (SQLite in-memory testing config)
```

---

## 3. Database Schema & Relationships (`hospital_management`)

| Table | Purpose | Key Relationships |
|---|---|---|
| `users` | Authentication, role (`patient`, `doctor`, `admin`), active flag | 1-to-1 with `patients` or `doctors` |
| `specializations` | Medical departments & Bootstrap icon classes | 1-to-Many with `doctors` |
| `patients` | Patient DOB, gender, address, blood group, emergency contact | Belongs to `users`; 1-to-Many with `appointments` |
| `doctors` | Qualification, experience, fee, bio, photo, availability flag | Belongs to `users` & `specializations`; 1-to-Many with `doctor_availability` & `appointments` |
| `doctor_availability` | Per-weekday working hours (`0=Mon .. 6=Sun`) & slot length | Belongs to `doctors`; unique `(doctor_id, day_of_week)` |
| `appointments` | Unique `appointment_code`, date, time, reason, notes, status | Belongs to `patients` & `doctors`; indexed on `(doctor_id, appointment_date, appointment_time)` |

---

## 4. Installation & Setup Guide (Windows / VS Code)

### Prerequisites
- Python 3.10+ (check **Add Python to PATH** during installation)
- MySQL Server 8.0+ (or XAMPP / MySQL Workbench)
- VS Code + Git

### Step 1: Open in VS Code & Create Virtual Environment
```powershell
cd path\to\hospital-management-system
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### Step 2: Configure MySQL Database
1. Start your MySQL Server.
2. Run the SQL schema in MySQL Workbench or MySQL CLI:
   ```sql
   SOURCE schema.sql;
   ```
   *(Or run `mysql -u root -p < schema.sql` in terminal.)*

### Step 3: Configure `.env`
Copy `.env.example` to `.env` and set your MySQL password and `SECRET_KEY`:
```powershell
Copy-Item .env.example .env
```

### Step 4: Initialize Tables, Admin Account & Fictional Sample Data
```powershell
$env:FLASK_APP = "app.py"
flask init-db
flask seed-db
```
To create a custom administrator securely via CLI:
```powershell
flask create-admin
```

### Step 5: Run the Application
```powershell
flask run
```
Open `http://127.0.0.1:5000` in your browser.

---

## 5. Fictional Sample Credentials (After Running `flask seed-db`)

> **Disclaimer:** All seeded records and homepage testimonials are strictly fictional sample data created for demonstration and testing.

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@medicarehospital.local` | `AdminDemo@123` *(or `.env` `ADMIN_PASSWORD`)* |
| **Doctor** | `dr.ananya@medicarehospital.local` | `DoctorDemo@123` |
| **Patient** | `aarav.patient@example.local` | `PatientDemo@123` |

---

## 6. Running Automated Tests

The test suite uses `TestingConfig` (isolated in-memory SQLite database) so it does not overwrite your MySQL data:
```powershell
pytest -v
```

---

## 7. Cloud Deployment (Render / Railway + Managed PostgreSQL)

Production deployment artifacts included:
- [Procfile](Procfile) — Gunicorn entrypoint (`gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 120`)
- [render.yaml](render.yaml) — Render Blueprint (Web Service + Managed PostgreSQL + `/health` check)
- [.python-version](.python-version) — Pins Python `3.12.10`
- `migrations/` — Alembic schema migrations (`flask db upgrade`)

### Quick Render Deployment Steps
1. Push the repository to GitHub (verify `.env` and `hospital.db` are **not** committed).
2. In Render, click **New + -> Blueprint**, connect your GitHub repo (`render.yaml` is detected automatically).
3. Enter `ADMIN_PASSWORD` when prompted (leave `SEED_DEMO_DATA=false` for real data, or `true` for demo data).
4. Once deployed, verify `https://<your-service>.onrender.com/health` returns `{"status": "ok", "database": "connected"}`.

---

## Screenshots

| Page / Module | Preview Description |
|---|---|
| **Homepage (`/`)** | Medical hero banner (*"Your Health, Our Priority"*), specialization cards, available doctors, sample testimonials, and contact info. |
| **Patient Booking (`/patient/book/<id>`)** | Interactive date picker and live AJAX consultation slot grid preventing double-bookings. |
| **Doctor Dashboard (`/doctor/dashboard`)** | Today's visit queue, Accept/Reject/Complete workflow, Chart.js status breakdown, and weekly schedule editor. |
| **Admin Dashboard (`/admin/dashboard`)** | KPI metrics, Chart.js analytics by status & specialization, Doctor/Patient CRUD, and CSV report export. |

*(Add screenshots to `docs/screenshots/` and embed them here after capturing from your live deployment.)*

---

## 8. Uploading to GitHub

```powershell
git init
git add .
git commit -m "Initial commit: Hospital Appointment Management System"
git branch -M main
git remote add origin https://github.com/<your-username>/hospital-management-system.git
git push -u origin main
```
*(`.env`, `hospital.db`, and `venv/` are excluded automatically via `.gitignore`.)*
