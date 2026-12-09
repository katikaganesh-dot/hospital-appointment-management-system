import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Hospital,
  Menu,
  X,
  LayoutDashboard,
  User,
  LogOut,
  LogIn,
  UserPlus,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    const prevRole = user?.role;
    logout();
    setMobileOpen(false);
    showToast("You have been logged out securely.", "info");
    if (prevRole === "admin") navigate("/admin/login");
    else if (prevRole === "patient") navigate("/patient/login");
    else navigate("/login");
  };

  const closeMenu = () => setMobileOpen(false);

  return (
    <nav className="no-print sticky top-0 z-40 border-b border-med-border bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link
            to="/"
            onClick={closeMenu}
            className="flex items-center gap-2.5 font-bold text-med-navy text-lg shrink-0"
          >
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-med-primary to-sky-400 text-white shadow-md shadow-blue-500/25">
              <Hospital className="h-5 w-5" />
            </span>
            <span>MediCare Plus Hospital</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex items-center gap-6 text-sm font-medium text-med-navy">
            <Link to="/" className="hover:text-med-primary transition">
              Home
            </Link>
            <a href="/#about" className="hover:text-med-primary transition">
              About
            </a>
            <Link to="/doctors" className="hover:text-med-primary transition">
              Doctors
            </Link>
            <a href="/#services" className="hover:text-med-primary transition">
              Services
            </a>
            <a href="/#contact" className="hover:text-med-primary transition">
              Contact
            </a>
          </div>

          {/* Desktop Auth Actions */}
          <div className="hidden lg:flex items-center gap-2.5">
            {isAuthenticated && user ? (
              <>
                {user.role === "patient" && (
                  <>
                    <Link
                      to="/patient/dashboard"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-med-primary px-3 py-1.5 text-xs font-semibold text-med-primary hover:bg-med-light transition"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      Patient Dashboard
                    </Link>
                    <Link
                      to="/patient/profile"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-med-navy hover:bg-slate-100 transition"
                    >
                      <User className="h-3.5 w-3.5" />
                      {user.fullName}
                    </Link>
                  </>
                )}

                {user.role === "doctor" && (
                  <>
                    <Link
                      to="/doctor/dashboard"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-med-primary px-3 py-1.5 text-xs font-semibold text-med-primary hover:bg-med-light transition"
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      Doctor Dashboard
                    </Link>
                    <Link
                      to="/doctor/profile"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-med-navy hover:bg-slate-100 transition"
                    >
                      <User className="h-3.5 w-3.5" />
                      Dr. {user.fullName}
                    </Link>
                  </>
                )}

                {user.role === "admin" && (
                  <>
                    <Link
                      to="/admin/dashboard"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-med-primary px-3 py-1.5 text-xs font-semibold text-med-primary hover:bg-med-light transition"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Admin Dashboard
                    </Link>
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-semibold text-med-primary">
                      {user.fullName}
                    </span>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/patient/login" className="btn-med-outline py-2">
                  <LogIn className="h-4 w-4" />
                  Patient Login
                </Link>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-med-primary" />
                  Admin Login
                </Link>
                <Link to="/register" className="btn-med-primary py-2">
                  <UserPlus className="h-4 w-4" />
                  Register
                </Link>
              </>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-med-navy hover:bg-slate-50"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-med-border py-4 space-y-3">
            <div className="flex flex-col gap-2 text-sm font-medium">
              <Link to="/" onClick={closeMenu} className="py-1.5 hover:text-med-primary">
                Home
              </Link>
              <a href="/#about" onClick={closeMenu} className="py-1.5 hover:text-med-primary">
                About
              </a>
              <Link to="/doctors" onClick={closeMenu} className="py-1.5 hover:text-med-primary">
                Doctors
              </Link>
              <a href="/#services" onClick={closeMenu} className="py-1.5 hover:text-med-primary">
                Services
              </a>
              <a href="/#contact" onClick={closeMenu} className="py-1.5 hover:text-med-primary">
                Contact
              </a>
            </div>

            <div className="pt-2 border-t border-med-border flex flex-wrap gap-2">
              {isAuthenticated && user ? (
                <>
                  {user.role === "patient" && (
                    <>
                      <Link to="/patient/dashboard" onClick={closeMenu} className="btn-med-outline flex-1">
                        Patient Dashboard
                      </Link>
                      <Link to="/patient/profile" onClick={closeMenu} className="btn-med-outline flex-1">
                        Profile
                      </Link>
                    </>
                  )}
                  {user.role === "doctor" && (
                    <>
                      <Link to="/doctor/dashboard" onClick={closeMenu} className="btn-med-outline flex-1">
                        Doctor Dashboard
                      </Link>
                      <Link to="/doctor/profile" onClick={closeMenu} className="btn-med-outline flex-1">
                        Profile
                      </Link>
                    </>
                  )}
                  {user.role === "admin" && (
                    <Link to="/admin/dashboard" onClick={closeMenu} className="btn-med-outline flex-1">
                      Admin Dashboard
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full rounded-xl border border-rose-200 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/patient/login" onClick={closeMenu} className="btn-med-outline flex-1 min-w-[130px] whitespace-nowrap">
                    Patient Login
                  </Link>
                  <Link to="/admin/login" onClick={closeMenu} className="btn-med-outline flex-1 min-w-[130px] whitespace-nowrap">
                    Admin Login
                  </Link>
                  <Link to="/register" onClick={closeMenu} className="btn-med-primary flex-1 min-w-[130px] whitespace-nowrap">
                    Register
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
