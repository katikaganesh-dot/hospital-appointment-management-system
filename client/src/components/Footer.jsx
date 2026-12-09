import { Link } from "react-router-dom";
import { Hospital, MapPin, Phone, Mail } from "lucide-react";

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="no-print bg-[#0b2239] text-slate-300 mt-16 pt-12 pb-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 text-white font-bold text-lg mb-3">
              <Hospital className="h-5 w-5 text-sky-400" />
              <span>MediCare Plus Hospital</span>
            </div>
            <p className="text-sm text-slate-300/90 leading-relaxed mb-3">
              A modern full-stack MERN Hospital Appointment Management System connecting
              patients, doctors, and hospital administrators with real-time slot scheduling.
            </p>
            <span className="inline-block rounded-lg bg-sky-900/60 border border-sky-700/60 px-2.5 py-1 text-xs font-semibold text-sky-200">
              MERN Stack Platform
            </span>
          </div>

          <div>
            <h6 className="text-white font-semibold mb-3 text-sm uppercase tracking-wider">
              Quick Links
            </h6>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/" className="hover:text-sky-400 transition">
                  Home
                </Link>
              </li>
              <li>
                <a href="/#about" className="hover:text-sky-400 transition">
                  About Us
                </a>
              </li>
              <li>
                <Link to="/doctors" className="hover:text-sky-400 transition">
                  Find Doctors
                </Link>
              </li>
              <li>
                <a href="/#services" className="hover:text-sky-400 transition">
                  Our Services
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h6 className="text-white font-semibold mb-3 text-sm uppercase tracking-wider">
              Portals
            </h6>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/patient/login" className="hover:text-sky-400 transition">
                  Patient Login
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="hover:text-sky-400 transition">
                  Admin Login
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-sky-400 transition">
                  Doctor / Staff Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-sky-400 transition">
                  Patient Registration
                </Link>
              </li>
              <li>
                <a href="/#contact" className="hover:text-sky-400 transition">
                  Emergency &amp; Support
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h6 className="text-white font-semibold mb-3 text-sm uppercase tracking-wider">
              Contact Us
            </h6>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
                <span>100 Health Avenue, Tech Park Road, Bengaluru 560001</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-sky-400 shrink-0" />
                <span>+91 80 4123 9000</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-sky-400 shrink-0" />
                <span>care@medicarehospital.local</span>
              </li>
            </ul>
          </div>
        </div>

        <hr className="border-slate-700/80 my-8" />

        <div className="flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-slate-400">
          <span>&copy; {year} MediCare Plus Hospital. All rights reserved.</span>
          <span>Built with MongoDB, Express.js, React, Vite &amp; Tailwind CSS</span>
        </div>
      </div>
    </footer>
  );
}
