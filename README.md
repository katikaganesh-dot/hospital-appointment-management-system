# MediCare Plus — Hospital Management System (MERN + MongoDB Atlas)

**Architecture:** `React + Vite (client/) → Express.js + Node.js (server/) → MongoDB Atlas (Mongoose ODM)`

---

## 1. Technology Stack

- **Frontend (`client/`):** React.js 18, Vite, Tailwind CSS, React Router DOM v6, Axios, React Context API, React Hook Form, Zod, Lucide React
- **Backend (`server/`):** Node.js, Express.js REST API, Mongoose ODM (MongoDB Atlas), JWT Authentication, bcrypt (`bcryptjs`), Cloudinary (`cloudinary` + `multer`), Helmet, CORS, Rate Limiting, Nodemailer
- **Testing & Tools:** Node Test Runner (`node:test`) + Supertest, Postman Collection, Render (`render.yaml`), Vercel (`client/vercel.json`)

---

## 2. MongoDB Atlas Collections (`server/src/models/`)

- `users` (`User`) — Authentication, roles (`patient`, `doctor`, `admin`), bcrypt hashes (`select: false`)
- `departments` (`Department`) — Clinical departments & icons
- `patients` (`Patient`) — Patient profile linked 1:1 to `User`
- `doctors` (`Doctor`) — Doctor profile linked to `User` and `Department`, Cloudinary photo URLs
- `doctor_availabilities` (`DoctorAvailability`) — Weekly consultation windows per doctor
- `appointments` (`Appointment`) — Slot-locked bookings linked to `Patient` and `Doctor`
- `prescriptions` (`Prescription`) — Issued medications & diagnosis linked to `Appointment`, `Patient`, and `Doctor`
- `medical_records` (`MedicalRecord`) — Consultation notes, vitals, and lab summaries linked to `Patient`, `Doctor`, and `Appointment`
- `payments` (`Payment`) — Consultation fee tracking & payments linked to `Appointment`, `Patient`, and `Doctor`

---

## 3. Environment Setup (`MONGODB_URI`)

1. Configure `server/.env` from `server/.env.example`:
   ```powershell
   cd hospital-appointment-management-system-main\server
   Copy-Item .env.example .env
   ```
   Set `MONGODB_URI` to your MongoDB Atlas connection string (`mongodb+srv://...`) and `JWT_SECRET` to a strong random string. Credentials are never hardcoded and never exposed to `client/`.

2. Install & seed backend:
   ```powershell
   npm install
   npm run seed
   npm test
   npm run dev
   ```
   *(If migrating existing SQL records from MySQL/PostgreSQL/SQLite without deleting the source DB, set `SOURCE_DATABASE_URL` in `server/.env` and run `npm run migrate:sql-to-mongo`.)*

3. Install & run frontend (`client/`):
   ```powershell
   cd ..\client
   npm install
   Copy-Item .env.example .env
   npm run dev
   ```
   Open `http://localhost:5173`.
