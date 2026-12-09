import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Briefcase, IndianRupee, CheckCircle, PauseCircle, CalendarPlus, LogIn } from "lucide-react";
import apiClient, { extractErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { formatTime12h } from "../utils/formatters";
import DoctorAvatar from "../components/DoctorAvatar";
import LoadingSpinner from "../components/LoadingSpinner";

export default function DoctorDetailPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const [doctor, setDoctor] = useState(null);
  const [availabilities, setAvailabilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiClient
      .get(`/doctors/${id}`)
      .then((res) => {
        if (!active) return;
        setDoctor(res.data.data.doctor);
        setAvailabilities(res.data.data.availabilities || []);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Doctor not found."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <LoadingSpinner label="Loading doctor profile..." />;

  if (error || !doctor) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="med-card p-8">
          <h2 className="text-xl font-bold mb-2">Doctor Unavailable</h2>
          <p className="text-sm text-med-muted mb-5">{error || "Doctor not found."}</p>
          <Link to="/doctors" className="btn-med-primary">
            Back to Doctors Directory
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <Link
        to="/doctors"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-med-primary hover:underline mb-5"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Doctors Directory
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 med-card p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 mb-6">
            <DoctorAvatar
              src={doctor.profilePhoto}
              alt={`Dr. ${doctor.user?.fullName}`}
              size="lg"
            />
            <div>
              <span className="inline-block rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-med-primary mb-2">
                {doctor.specialization?.name}
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-med-navy mb-1">
                Dr. {doctor.user?.fullName}
              </h1>
              <p className="text-sm text-med-muted mb-3">{doctor.qualification}</p>
              <div className="flex flex-wrap gap-4 text-xs font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="h-4 w-4 text-med-primary" />
                  {doctor.experienceYears} Years Experience
                </span>
                <span className="inline-flex items-center gap-1">
                  <IndianRupee className="h-4 w-4 text-med-primary" />
                  &#8377;{Number(doctor.consultationFee).toFixed(2)} Fee
                </span>
                {doctor.isAvailable ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                    <CheckCircle className="h-4 w-4" />
                    Accepting Appointments
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-500 font-semibold">
                    <PauseCircle className="h-4 w-4" />
                    Currently Unavailable
                  </span>
                )}
              </div>
            </div>
          </div>

          <h2 className="text-lg font-bold text-med-navy mb-2">About</h2>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            {doctor.bio ||
              "Dedicated specialist committed to evidence-based patient care."}
          </p>

          <h2 className="text-lg font-bold text-med-navy mb-3">
            Consultation Schedule
          </h2>
          {availabilities.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border border-med-border rounded-xl overflow-hidden">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-4 py-3 text-left">Day</th>
                    <th className="px-4 py-3 text-left">Consultation Hours</th>
                    <th className="px-4 py-3 text-left">Slot Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {availabilities.map((slot) => (
                    <tr key={slot._id || slot.dayOfWeek}>
                      <td className="px-4 py-3 font-semibold">{slot.dayName}</td>
                      <td className="px-4 py-3">
                        {formatTime12h(slot.startTime)} &ndash;{" "}
                        {formatTime12h(slot.endTime)}
                      </td>
                      <td className="px-4 py-3">{slot.slotDurationMinutes} mins</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-med-muted">Schedule not configured yet.</p>
          )}
        </div>

        <div className="lg:col-span-4">
          <div className="med-card p-6">
            <h3 className="text-lg font-bold text-med-navy mb-2">
              Book Consultation
            </h3>
            <p className="text-xs text-med-muted mb-4">
              Select your preferred date and available time slot with Dr.{" "}
              {doctor.user?.fullName}.
            </p>
            <div className="rounded-xl border border-med-border bg-slate-50 p-4 mb-5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-med-muted">Consultation Fee</span>
                <span className="font-bold text-med-navy">
                  &#8377;{Number(doctor.consultationFee).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-med-muted">Department</span>
                <span className="font-semibold text-med-navy">
                  {doctor.specialization?.name}
                </span>
              </div>
            </div>

            {doctor.isAvailable ? (
              isAuthenticated && user?.role === "patient" ? (
                <Link
                  to={`/patient/book/${doctor._id}`}
                  className="btn-med-primary w-full"
                >
                  <CalendarPlus className="h-4 w-4" />
                  Choose Date &amp; Time
                </Link>
              ) : isAuthenticated ? (
                <div className="rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900">
                  Signed in as <strong className="capitalize">{user.role}</strong>.
                  Patients book appointments from a patient account.
                </div>
              ) : (
                <div className="space-y-2.5">
                  <Link
                    to={`/patient/login?next=${encodeURIComponent(`/patient/book/${doctor._id}`)}`}
                    className="btn-med-primary w-full"
                  >
                    <LogIn className="h-4 w-4" />
                    Login to Book Appointment
                  </Link>
                  <Link to="/register" className="btn-med-outline w-full">
                    Register as Patient
                  </Link>
                </div>
              )
            ) : (
              <button
                type="button"
                disabled
                className="w-full rounded-xl bg-slate-200 py-2.5 text-sm font-semibold text-slate-500 cursor-not-allowed"
              >
                Currently Unavailable
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
