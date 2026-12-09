import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  CalendarPlus,
  Users,
  Clock,
  FileText,
  UserCheck,
  ArrowRight,
  CalendarCheck2,
  Shield,
  Bell,
  TrendingUp,
  MapPin,
  Phone,
  Mail,
  LogIn,
  UserPlus,
  GraduationCap,
  Briefcase,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import DoctorAvatar from "../components/DoctorAvatar";
import SpecializationIcon from "../components/SpecializationIcon";
import LoadingSpinner from "../components/LoadingSpinner";

export default function HomePage() {
  const { user, isAuthenticated } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiClient
      .get("/public/home")
      .then((res) => {
        if (active) setData(res.data.data);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Unable to load hospital data."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading MediCare Plus Hospital..." />;

  const hospital = data?.hospital || {
    name: "MediCare Plus Hospital",
    email: "care@medicarehospital.local",
    phone: "+91 80 4123 9000",
    address: "100 Health Avenue, Tech Park Road, Bengaluru 560001",
  };
  const stats = data?.stats || {
    doctorsCount: 0,
    specializationsCount: 0,
    patientsCount: 0,
    completedAppointments: 0,
  };
  const specializations = data?.specializations || [];
  const doctors = data?.doctors || [];

  return (
    <div>
      {error && (
        <div className="mx-auto max-w-7xl px-4 pt-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="border-b border-med-border bg-gradient-to-br from-white via-[#eaf4ff] to-[#dbeeff] py-14 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-med-border bg-white px-4 py-1.5 text-xs font-semibold text-med-primary shadow-sm mb-4">
                <ShieldCheck className="h-4 w-4" />
                Trusted Digital Healthcare Platform
              </span>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-med-navy mb-4">
                Your Health, Our Priority
              </h1>
              <p className="text-base sm:text-lg text-med-muted mb-7 leading-relaxed">
                {hospital.name} delivers seamless outpatient care by connecting
                patients with experienced specialists. Browse verified doctors,
                check live slot availability, and book appointments online in seconds.
              </p>

              <div className="flex flex-wrap gap-3 mb-8">
                {isAuthenticated && user?.role === "patient" ? (
                  <Link to="/patient/doctors" className="btn-med-primary px-6 py-3 text-base">
                    <CalendarPlus className="h-5 w-5" />
                    Book Appointment
                  </Link>
                ) : isAuthenticated ? (
                  <Link to="/doctors" className="btn-med-primary px-6 py-3 text-base">
                    Explore Doctors
                  </Link>
                ) : (
                  <Link to="/register" className="btn-med-primary px-6 py-3 text-base">
                    <CalendarPlus className="h-5 w-5" />
                    Book Appointment
                  </Link>
                )}
                <Link to="/doctors" className="btn-med-outline px-6 py-3 text-base">
                  <Users className="h-5 w-5" />
                  View Doctors
                </Link>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
                <div>
                  <div className="text-2xl font-extrabold text-med-primary">
                    {stats.doctorsCount}+
                  </div>
                  <div className="text-xs text-med-muted">Active Doctors</div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-med-primary">
                    {stats.specializationsCount}
                  </div>
                  <div className="text-xs text-med-muted">Specializations</div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-med-primary">
                    {stats.patientsCount}+
                  </div>
                  <div className="text-xs text-med-muted">Registered Patients</div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-med-primary">24/7</div>
                  <div className="text-xs text-med-muted">Online Booking</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="med-card p-6 sm:p-7 rounded-3xl shadow-lg shadow-blue-500/10">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-med-primary mb-1">
                      Live Scheduling
                    </span>
                    <h3 className="text-lg font-bold text-med-navy">
                      Quick Care Overview
                    </h3>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-med-light text-med-primary flex items-center justify-center">
                    <SpecializationIcon iconClass="bi-heart-pulse" className="h-6 w-6" />
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <Clock className="h-7 w-7 text-med-primary shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">Real-Time Slot Availability</div>
                      <div className="text-xs text-med-muted">
                        Zero double-booking with database-enforced slot locking.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <FileText className="h-7 w-7 text-med-primary shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">Digital Appointment Receipts</div>
                      <div className="text-xs text-med-muted">
                        Instant printable receipts and status notifications.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <UserCheck className="h-7 w-7 text-med-primary shrink-0" />
                    <div>
                      <div className="text-sm font-semibold">Role-Based Portals</div>
                      <div className="text-xs text-med-muted">
                        Dedicated dashboards for Patients, Doctors &amp; Admins.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Services Section */}
      <section id="services" className="py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="inline-block rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-med-primary mb-2">
              Medical Departments
            </span>
            <h2 className="text-3xl font-bold text-med-navy mb-2">Our Services</h2>
            <p className="text-sm text-med-muted max-w-xl mx-auto">
              Explore specialized departments staffed by qualified clinicians with
              transparent schedules and fees.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {specializations.length > 0 ? (
              specializations.map((spec) => (
                <div
                  key={spec._id}
                  className="med-card-hover p-6 flex flex-col justify-between group"
                >
                  <div>
                    <div className="h-12 w-12 rounded-xl bg-med-light text-med-primary flex items-center justify-center mb-4 group-hover:bg-med-primary group-hover:text-white transition">
                      <SpecializationIcon iconClass={spec.iconClass} />
                    </div>
                    <h3 className="text-lg font-bold text-med-navy mb-2">{spec.name}</h3>
                    <p className="text-sm text-med-muted mb-4">
                      {spec.description ||
                        "Specialized outpatient consultation and diagnostic follow-up care."}
                    </p>
                  </div>
                  <Link
                    to={`/doctors?specializationId=${spec._id}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-med-primary hover:underline"
                  >
                    Find {spec.name} Doctors
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ))
            ) : (
              <div className="col-span-full text-center text-sm text-med-muted py-8">
                No active specializations configured yet.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Available Doctors Section */}
      <section id="doctors" className="py-14 lg:py-16 bg-white border-y border-med-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <span className="inline-block rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-med-primary mb-2">
                Experienced Specialists
              </span>
              <h2 className="text-3xl font-bold text-med-navy mb-1">
                Available Doctors
              </h2>
              <p className="text-sm text-med-muted">
                Book directly with available physicians across our medical departments.
              </p>
            </div>
            <Link to="/doctors" className="btn-med-outline">
              Browse All Doctors
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctors.length > 0 ? (
              doctors.map((doc) => (
                <div key={doc._id} className="med-card-hover p-6 flex flex-col">
                  <div className="flex items-center gap-4 mb-4">
                    <DoctorAvatar src={doc.profilePhoto} alt={`Dr. ${doc.user?.fullName}`} />
                    <div>
                      <h3 className="text-lg font-bold text-med-navy">
                        Dr. {doc.user?.fullName}
                      </h3>
                      <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-med-primary">
                        {doc.specialization?.name}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-med-muted mb-3">
                    <GraduationCap className="h-4 w-4 text-med-primary shrink-0" />
                    <span>{doc.qualification}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-med-muted mb-5">
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-3.5 w-3.5 text-med-primary" />
                      {doc.experienceYears} yrs exp.
                    </span>
                    <span className="font-bold text-med-navy text-sm">
                      Fee: &#8377;{Number(doc.consultationFee).toFixed(0)}
                    </span>
                  </div>
                  <div className="mt-auto grid grid-cols-2 gap-2.5">
                    <Link
                      to={`/doctors/${doc._id}`}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-med-navy hover:bg-slate-50"
                    >
                      Profile
                    </Link>
                    <Link
                      to={
                        isAuthenticated && user?.role === "patient"
                          ? `/patient/book/${doc._id}`
                          : `/patient/login?next=${encodeURIComponent(`/patient/book/${doc._id}`)}`
                      }
                      className="btn-med-primary py-2 text-xs"
                    >
                      Book Now
                    </Link>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full text-center text-sm text-med-muted py-8">
                No doctors available at the moment.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Why Choose Us / About Section */}
      <section id="about" className="py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="inline-block rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-med-primary mb-2">
              About {hospital.name}
            </span>
            <h2 className="text-3xl font-bold text-med-navy mb-2">Why Choose Us</h2>
            <p className="text-sm text-med-muted max-w-xl mx-auto">
              Designed for clinical reliability, patient privacy, and effortless
              coordination between patients, doctors, and hospital administrators.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="med-card p-6 text-center">
              <div className="h-12 w-12 rounded-xl bg-med-light text-med-primary flex items-center justify-center mx-auto mb-3">
                <CalendarCheck2 className="h-6 w-6" />
              </div>
              <h4 className="font-bold text-med-navy mb-1">Conflict-Free Booking</h4>
              <p className="text-xs text-med-muted">
                Backend verification and unique slot indexing prevent overlapping bookings.
              </p>
            </div>
            <div className="med-card p-6 text-center">
              <div className="h-12 w-12 rounded-xl bg-med-light text-med-primary flex items-center justify-center mx-auto mb-3">
                <Shield className="h-6 w-6" />
              </div>
              <h4 className="font-bold text-med-navy mb-1">JWT &amp; Role Security</h4>
              <p className="text-xs text-med-muted">
                Bcrypt hashed credentials, signed JWT tokens, and strict RBAC protect records.
              </p>
            </div>
            <div className="med-card p-6 text-center">
              <div className="h-12 w-12 rounded-xl bg-med-light text-med-primary flex items-center justify-center mx-auto mb-3">
                <Bell className="h-6 w-6" />
              </div>
              <h4 className="font-bold text-med-navy mb-1">Instant Status Updates</h4>
              <p className="text-xs text-med-muted">
                Track every visit from Pending to Confirmed or Completed with notifications.
              </p>
            </div>
            <div className="med-card p-6 text-center">
              <div className="h-12 w-12 rounded-xl bg-med-light text-med-primary flex items-center justify-center mx-auto mb-3">
                <TrendingUp className="h-6 w-6" />
              </div>
              <h4 className="font-bold text-med-navy mb-1">Analytics &amp; Receipts</h4>
              <p className="text-xs text-med-muted">
                Live operational metrics for hospital oversight and printable patient receipts.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="pb-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="med-card p-6 sm:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
              <div>
                <span className="inline-block rounded-full bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-med-primary mb-2">
                  Get In Touch
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-med-navy mb-3">
                  Contact Information
                </h2>
                <p className="text-sm text-med-muted mb-6">
                  Need help with scheduling, doctor availability, or hospital
                  registration? Reach our outpatient desk anytime.
                </p>
                <div className="space-y-4">
                  <div className="flex items-center gap-3.5">
                    <div className="h-11 w-11 rounded-xl bg-med-light text-med-primary flex items-center justify-center shrink-0">
                      <MapPin className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Hospital Address</div>
                      <div className="text-xs text-med-muted">{hospital.address}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <div className="h-11 w-11 rounded-xl bg-med-light text-med-primary flex items-center justify-center shrink-0">
                      <Phone className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Helpline &amp; Reception</div>
                      <div className="text-xs text-med-muted">
                        {hospital.phone} (Mon–Sat, 8:00 AM – 8:00 PM)
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3.5">
                    <div className="h-11 w-11 rounded-xl bg-med-light text-med-primary flex items-center justify-center shrink-0">
                      <Mail className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold">Email Support</div>
                      <div className="text-xs text-med-muted">{hospital.email}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-med-border bg-slate-50/80 p-6">
                <h3 className="text-lg font-bold text-med-navy mb-2">
                  Quick Portal Access
                </h3>
                <p className="text-xs text-med-muted mb-5 leading-relaxed">
                  New patients can create an account online. Doctors and administrators
                  sign in using credentials provisioned by the system administrator.
                </p>
                <div className="space-y-2.5">
                  <Link to="/register" className="btn-med-primary w-full py-2.5">
                    <UserPlus className="h-4 w-4" />
                    Register as New Patient
                  </Link>
                  <Link to="/patient/login" className="btn-med-outline w-full py-2.5">
                    <LogIn className="h-4 w-4" />
                    Patient Portal Login
                  </Link>
                  <Link
                    to="/admin/login"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    <ShieldCheck className="h-4 w-4 text-med-primary" />
                    Admin Console Login
                  </Link>
                  <Link to="/login" className="block text-center text-xs font-semibold text-med-muted hover:text-med-primary pt-1">
                    Doctor / Staff Portal Login →
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
