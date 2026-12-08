import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarPlus,
  ListChecks,
  UserCog,
  CalendarDays,
  Clock,
  CheckCircle2,
  XCircle,
  Receipt,
  X,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { formatDateShort, formatTime12h } from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import DoctorAvatar from "../../components/DoctorAvatar";
import { DoughnutChart } from "../../components/Charts";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function PatientDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQ, setSearchQ] = useState("");
  const [searchSpec, setSearchSpec] = useState("");

  const loadDashboard = async () => {
    try {
      const res = await apiClient.get("/patient/dashboard");
      setData(res.data.data);
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to load dashboard."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleCancel = async (appt) => {
    if (!window.confirm(`Cancel appointment ${appt.appointmentCode}?`)) return;
    try {
      const res = await apiClient.patch(`/patient/appointments/${appt._id}/cancel`);
      showToast(res.data.message, "success");
      loadDashboard();
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to cancel appointment."), "danger");
    }
  };

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQ.trim()) params.set("q", searchQ.trim());
    if (searchSpec) params.set("specializationId", searchSpec);
    navigate(`/patient/doctors?${params.toString()}`);
  };

  if (loading) return <LoadingSpinner label="Loading patient dashboard..." />;

  const stats = data?.stats || {};
  const upcoming = data?.upcomingAppointments || [];
  const history = data?.historyAppointments || [];
  const doctors = data?.availableDoctors || [];
  const specializations = data?.specializations || [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-med-primary mb-1.5">
            Patient Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Welcome, {user?.fullName}
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Manage your consultations, search doctors, and track appointment statuses.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/patient/doctors" className="btn-med-primary">
            <CalendarPlus className="h-4 w-4" />
            Book New Appointment
          </Link>
          <Link to="/patient/appointments" className="btn-med-outline">
            <ListChecks className="h-4 w-4" />
            All Appointments
          </Link>
          <Link to="/patient/records" className="btn-med-outline">
            Records &amp; Payments
          </Link>
          <Link
            to="/patient/profile"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-med-navy hover:bg-slate-50"
          >
            <UserCog className="h-4 w-4" />
            Profile
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Total Bookings</div>
            <div className="text-2xl font-extrabold text-med-navy mt-0.5">
              {stats.total || 0}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-blue-50 text-med-primary flex items-center justify-center">
            <CalendarDays className="h-5 w-5" />
          </span>
        </div>
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Upcoming</div>
            <div className="text-2xl font-extrabold text-med-primary mt-0.5">
              {stats.upcoming || 0}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Clock className="h-5 w-5" />
          </span>
        </div>
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Completed</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-0.5">
              {stats.completed || 0}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="h-5 w-5" />
          </span>
        </div>
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Cancelled / Rejected</div>
            <div className="text-2xl font-extrabold text-slate-600 mt-0.5">
              {(stats.cancelled || 0) + (stats.rejected || 0)}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
            <XCircle className="h-5 w-5" />
          </span>
        </div>
      </div>

      {/* Upcoming + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 med-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-med-navy">
              Upcoming Appointments
            </h2>
            <Link
              to="/patient/appointments?status=upcoming"
              className="text-xs font-semibold text-med-primary hover:underline"
            >
              View all
            </Link>
          </div>

          {upcoming.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Doctor</th>
                    <th className="px-3 py-2.5 text-left">Date &amp; Time</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {upcoming.map((appt) => (
                    <tr key={appt._id}>
                      <td className="px-3 py-3">
                        <div className="font-semibold">
                          Dr. {appt.doctor?.user?.fullName}
                        </div>
                        <div className="text-xs text-med-muted">
                          {appt.doctor?.specialization?.name} &middot;{" "}
                          {appt.appointmentCode}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="font-semibold">
                          {formatDateShort(appt.appointmentDate)}
                        </div>
                        <div className="text-med-muted">
                          {formatTime12h(appt.appointmentTime)}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap space-x-1.5">
                        <Link
                          to={`/patient/appointments/${appt._id}/receipt`}
                          className="inline-flex items-center justify-center rounded-lg border border-med-primary p-1.5 text-med-primary hover:bg-med-light"
                          title="Receipt"
                        >
                          <Receipt className="h-4 w-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleCancel(appt)}
                          className="inline-flex items-center justify-center rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Cancel Appointment"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-med-muted text-sm">
              <p className="mb-3">No upcoming appointments scheduled.</p>
              <Link to="/patient/doctors" className="btn-med-primary py-2 text-xs">
                Find a Doctor
              </Link>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 med-card p-5 sm:p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Appointment Summary
          </h2>
          {stats.total > 0 ? (
            <DoughnutChart
              data={{
                Pending: stats.pending,
                Confirmed: stats.confirmed,
                Completed: stats.completed,
                Cancelled: stats.cancelled,
                Rejected: stats.rejected,
              }}
            />
          ) : (
            <p className="text-center text-xs text-med-muted py-12">
              Book your first appointment to see visual statistics here.
            </p>
          )}
        </div>
      </div>

      {/* Available Doctors Quick Search */}
      <div className="med-card p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold text-med-navy">Available Doctors</h2>
            <p className="text-xs text-med-muted">
              Quickly search or filter specialists to book a consultation
            </p>
          </div>
          <form onSubmit={handleQuickSearch} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Doctor name..."
              className="input-med py-1.5 text-xs w-44"
            />
            <select
              value={searchSpec}
              onChange={(e) => setSearchSpec(e.target.value)}
              className="input-med py-1.5 text-xs w-44"
            >
              <option value="">All Specializations</option>
              {specializations.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-med-primary py-1.5 px-3 text-xs">
              Search
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {doctors.map((doc) => (
            <div
              key={doc._id}
              className="rounded-xl border border-med-border bg-slate-50/70 p-4 flex flex-col"
            >
              <div className="flex items-center gap-3 mb-2">
                <DoctorAvatar
                  src={doc.profilePhoto}
                  alt={`Dr. ${doc.user?.fullName}`}
                  size="sm"
                />
                <div>
                  <div className="font-bold text-sm">Dr. {doc.user?.fullName}</div>
                  <div className="text-xs text-med-primary font-medium">
                    {doc.specialization?.name}
                  </div>
                </div>
              </div>
              <div className="text-xs text-med-muted mb-3">
                {doc.qualification} &middot; Fee: &#8377;
                {Number(doc.consultationFee).toFixed(0)}
              </div>
              <Link
                to={`/patient/book/${doc._id}`}
                className="btn-med-outline py-1.5 text-xs mt-auto"
              >
                Book Appointment
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Appointment History */}
      <div className="med-card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-med-navy">
            Recent Appointment History
          </h2>
          <Link
            to="/patient/appointments"
            className="text-xs font-semibold text-med-primary hover:underline"
          >
            Full History
          </Link>
        </div>

        {history.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                <tr>
                  <th className="px-3 py-2.5 text-left">Code</th>
                  <th className="px-3 py-2.5 text-left">Doctor</th>
                  <th className="px-3 py-2.5 text-left">Date &amp; Time</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-left">Doctor Notes</th>
                  <th className="px-3 py-2.5 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-med-border">
                {history.map((appt) => (
                  <tr key={appt._id}>
                    <td className="px-3 py-3 text-xs font-semibold text-med-primary">
                      {appt.appointmentCode}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold">
                        Dr. {appt.doctor?.user?.fullName}
                      </div>
                      <div className="text-xs text-med-muted">
                        {appt.doctor?.specialization?.name}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {formatDateShort(appt.appointmentDate)} &middot;{" "}
                      {formatTime12h(appt.appointmentTime)}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={appt.status} />
                    </td>
                    <td className="px-3 py-3 text-xs text-med-muted">
                      {appt.doctorNotes || "—"}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link
                        to={`/patient/appointments/${appt._id}/receipt`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-med-navy hover:bg-slate-50"
                      >
                        Receipt
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-med-muted">No past appointments yet.</p>
        )}
      </div>
    </div>
  );
}
