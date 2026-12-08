import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarRange,
  List,
  UserCog,
  CalendarDays,
  Hourglass,
  CheckSquare,
  ClipboardCheck,
  Check,
  X,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { formatDateShort, formatTime12h } from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import { DoughnutChart } from "../../components/Charts";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function DoctorDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notesById, setNotesById] = useState({});

  const loadDashboard = async () => {
    try {
      const res = await apiClient.get("/doctor/dashboard");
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

  const handleStatusAction = async (apptId, action, code) => {
    if (
      action === "reject" &&
      !window.confirm(`Reject appointment request ${code}?`)
    ) {
      return;
    }
    try {
      const res = await apiClient.patch(`/doctor/appointments/${apptId}/status`, {
        action,
        doctorNotes: notesById[apptId] || "",
      });
      showToast(res.data.message, "success");
      loadDashboard();
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to update status."), "danger");
    }
  };

  if (loading) return <LoadingSpinner label="Loading doctor dashboard..." />;

  const doctor = data?.doctor;
  const stats = data?.stats || {};
  const chartCounts = data?.chartCounts || {};
  const todays = data?.todaysAppointments || [];
  const pending = data?.pendingRequests || [];
  const confirmed = data?.confirmedUpcoming || [];
  const availabilities = data?.availabilities || [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-med-primary mb-1.5">
            Doctor Portal &middot; {doctor?.specialization?.name}
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Welcome, Dr. {user?.fullName}
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Review today&apos;s consultations, approve pending requests, and manage your schedule.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/doctor/availability" className="btn-med-primary">
            <CalendarRange className="h-4 w-4" />
            Manage Availability
          </Link>
          <Link to="/doctor/appointments" className="btn-med-outline">
            <List className="h-4 w-4" />
            All Appointments
          </Link>
          <Link
            to="/doctor/profile"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-med-navy hover:bg-slate-50"
          >
            <UserCog className="h-4 w-4" />
            Profile
          </Link>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Today&apos;s Visits</div>
            <div className="text-2xl font-extrabold text-med-primary mt-0.5">
              {stats.todayCount || 0}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-blue-50 text-med-primary flex items-center justify-center">
            <CalendarDays className="h-5 w-5" />
          </span>
        </div>
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Pending Requests</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-0.5">
              {stats.pendingCount || 0}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Hourglass className="h-5 w-5" />
          </span>
        </div>
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Confirmed Upcoming</div>
            <div className="text-2xl font-extrabold text-sky-600 mt-0.5">
              {stats.confirmedCount || 0}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <CheckSquare className="h-5 w-5" />
          </span>
        </div>
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Completed</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-0.5">
              {stats.completedCount || 0}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <ClipboardCheck className="h-5 w-5" />
          </span>
        </div>
      </div>

      {/* Today's Appointments + Chart & Availability */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 med-card p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-med-navy">
              Today&apos;s Appointments
            </h2>
            <Link
              to="/doctor/appointments?dateFilter=today"
              className="text-xs font-semibold text-med-primary hover:underline"
            >
              View all today
            </Link>
          </div>
          {todays.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Time</th>
                    <th className="px-3 py-2.5 text-left">Patient</th>
                    <th className="px-3 py-2.5 text-left">Reason</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {todays.map((appt) => (
                    <tr key={appt._id}>
                      <td className="px-3 py-3 font-semibold whitespace-nowrap">
                        {formatTime12h(appt.appointmentTime)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold">
                          {appt.patient?.user?.fullName}
                        </div>
                        <div className="text-xs text-med-muted">
                          {appt.appointmentCode}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-med-muted max-w-xs truncate">
                        {appt.reason}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link
                          to={`/doctor/appointments/${appt._id}`}
                          className="inline-flex rounded-lg border border-med-primary px-2.5 py-1 text-xs font-semibold text-med-primary hover:bg-med-light"
                        >
                          Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-center text-sm text-med-muted py-10">
              No appointments scheduled for today.
            </p>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="med-card p-5 sm:p-6">
            <h2 className="text-lg font-bold text-med-navy mb-4">
              Appointment Breakdown
            </h2>
            <DoughnutChart data={chartCounts} />
          </div>

          <div className="med-card p-5 sm:p-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-med-navy">Active Availability</h3>
              <Link
                to="/doctor/availability"
                className="text-xs font-semibold text-med-primary hover:underline"
              >
                Edit
              </Link>
            </div>
            <div className="text-xs mb-3">
              Status:{" "}
              {doctor?.isAvailable ? (
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-semibold text-emerald-700">
                  Accepting Bookings
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                  Paused
                </span>
              )}
            </div>
            {availabilities.length > 0 ? (
              <ul className="space-y-1.5 text-xs">
                {availabilities.map((av) => (
                  <li key={av._id || av.dayOfWeek} className="flex justify-between">
                    <span className="font-semibold">{av.dayName}</span>
                    <span className="text-med-muted">
                      {formatTime12h(av.startTime)} - {formatTime12h(av.endTime)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-med-muted">No active days configured.</p>
            )}
          </div>
        </div>
      </div>

      {/* Pending Requests & Confirmed Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="med-card p-5 sm:p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Pending Appointment Requests
          </h2>
          {pending.length > 0 ? (
            <div className="space-y-3">
              {pending.map((appt) => (
                <div
                  key={appt._id}
                  className="rounded-xl border border-med-border bg-slate-50/70 p-4"
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div>
                      <div className="font-bold text-sm">
                        {appt.patient?.user?.fullName}
                      </div>
                      <div className="text-xs text-med-muted">
                        {formatDateShort(appt.appointmentDate)} at{" "}
                        {formatTime12h(appt.appointmentTime)} &middot;{" "}
                        {appt.appointmentCode}
                      </div>
                    </div>
                    <Link
                      to={`/doctor/appointments/${appt._id}`}
                      className="text-xs font-semibold text-med-primary hover:underline"
                    >
                      View
                    </Link>
                  </div>
                  <p className="text-xs text-slate-600 mb-3">{appt.reason}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleStatusAction(appt._id, "confirm", appt.appointmentCode)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleStatusAction(appt._id, "reject", appt.appointmentCode)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-med-muted">No pending requests right now.</p>
          )}
        </div>

        <div className="med-card p-5 sm:p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Confirmed Upcoming Appointments
          </h2>
          {confirmed.length > 0 ? (
            <div className="space-y-3">
              {confirmed.map((appt) => (
                <div
                  key={appt._id}
                  className="rounded-xl border border-med-border p-4"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="font-bold text-sm">
                        {appt.patient?.user?.fullName}
                      </div>
                      <div className="text-xs text-med-muted">
                        {formatDateShort(appt.appointmentDate)} at{" "}
                        {formatTime12h(appt.appointmentTime)}
                      </div>
                    </div>
                    <Link
                      to={`/doctor/appointments/${appt._id}`}
                      className="inline-flex rounded-lg border border-med-primary px-2.5 py-1 text-xs font-semibold text-med-primary hover:bg-med-light"
                    >
                      Open
                    </Link>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={notesById[appt._id] || ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [appt._id]: e.target.value,
                        }))
                      }
                      placeholder="Optional consultation notes..."
                      className="input-med py-1.5 text-xs flex-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        handleStatusAction(appt._id, "complete", appt.appointmentCode)
                      }
                      className="btn-med-primary py-1.5 px-3 text-xs whitespace-nowrap"
                    >
                      Mark Completed
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-med-muted">
              No confirmed upcoming appointments.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
