import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarCheck2,
  Clock,
  Edit3,
  Mail,
  Phone,
  Save,
  Stethoscope,
  Award,
  CheckCircle2,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import AdminLayout from "../../components/AdminLayout";
import DoctorAvatar from "../../components/DoctorAvatar";
import StatusBadge from "../../components/StatusBadge";
import LoadingSpinner from "../../components/LoadingSpinner";
import { formatDateShort, formatTime12h } from "../../utils/formatters";

export default function AdminDoctorDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [doctor, setDoctor] = useState(null);
  const [stats, setStats] = useState({
    totalAppointments: 0,
    completedAppointments: 0,
    activeAppointments: 0,
  });
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [isAvailable, setIsAvailable] = useState(true);
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingAvail, setSavingAvail] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [docRes, availRes] = await Promise.all([
        apiClient.get(`/admin/doctors/${id}`),
        apiClient.get(`/admin/doctors/${id}/availability`),
      ]);
      const d = docRes.data.data;
      setDoctor(d.doctor);
      setStats(
        d.stats || {
          totalAppointments: 0,
          completedAppointments: 0,
          activeAppointments: 0,
        }
      );
      setRecentAppointments(d.recentAppointments || []);
      setIsAvailable(Boolean(availRes.data.data.isAvailable));
      setSchedule(availRes.data.data.schedule || []);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load doctor profile."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const updateDay = (idx, patch) => {
    setSchedule((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const handleSaveAvailability = async (e) => {
    e.preventDefault();
    setSavingAvail(true);
    try {
      const res = await apiClient.put(`/admin/doctors/${id}/availability`, {
        isAvailable,
        schedule,
      });
      showToast(res.data.message || "Doctor availability saved.", "success");
      loadData();
    } catch (err) {
      showToast(
        extractErrorMessage(err, "Failed to update doctor availability."),
        "danger"
      );
    } finally {
      setSavingAvail(false);
    }
  };

  return (
    <AdminLayout
      title={doctor ? `Dr. ${doctor.user?.fullName}` : "Doctor Profile"}
      subtitle="View specialist details, appointment metrics, and weekly consultation schedule."
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/doctors"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Doctors
          </Link>
          {doctor && (
            <Link
              to={`/admin/doctors/${doctor._id}/edit`}
              className="btn-med-primary inline-flex items-center gap-1.5 text-xs"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Doctor
            </Link>
          )}
        </div>
      }
    >
      {loading ? (
        <LoadingSpinner label="Loading doctor profile..." />
      ) : !doctor ? (
        <div className="med-card p-10 text-center text-sm text-slate-500">
          Doctor profile not found.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Profile Summary & KPIs */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="med-card p-6 lg:col-span-2">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                <DoctorAvatar
                  src={doctor.profilePhoto}
                  alt={`Dr. ${doctor.user?.fullName}`}
                  size="lg"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-slate-900">
                      Dr. {doctor.user?.fullName}
                    </h2>
                    <StatusBadge
                      status={doctor.user?.isActive ? "Active" : "Inactive"}
                    />
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        doctor.isAvailable
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {doctor.isAvailable ? "Accepting Bookings" : "Booking Paused"}
                    </span>
                  </div>

                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700">
                    <Stethoscope className="h-4 w-4" />
                    {doctor.specialization?.name || doctor.department?.name || "General"}
                  </p>

                  <div className="grid gap-2 pt-1 text-xs text-slate-600 sm:grid-cols-2">
                    <p className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      {doctor.user?.email}
                    </p>
                    <p className="inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      {doctor.user?.phone || "No phone"}
                    </p>
                    <p className="inline-flex items-center gap-1.5">
                      <Award className="h-3.5 w-3.5 text-slate-400" />
                      {doctor.qualification} ({doctor.experienceYears} yrs exp.)
                    </p>
                    <p className="font-semibold text-slate-800">
                      Consultation Fee: ₹{Number(doctor.consultationFee || 0).toFixed(2)}
                    </p>
                  </div>

                  {doctor.bio && (
                    <p className="pt-2 text-xs leading-relaxed text-slate-600">
                      {doctor.bio}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              <div className="med-card flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Total Appointments
                  </p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">
                    {stats.totalAppointments}
                  </p>
                </div>
                <CalendarCheck2 className="h-8 w-8 text-blue-500/80" />
              </div>
              <div className="med-card flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">Completed</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-600">
                    {stats.completedAppointments}
                  </p>
                </div>
                <CheckCircle2 className="h-8 w-8 text-emerald-500/80" />
              </div>
              <div className="med-card flex items-center justify-between p-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Pending / Confirmed
                  </p>
                  <p className="mt-1 text-2xl font-bold text-amber-600">
                    {stats.activeAppointments}
                  </p>
                </div>
                <Clock className="h-8 w-8 text-amber-500/80" />
              </div>
            </div>
          </div>

          {/* Weekly Availability Management */}
          <form onSubmit={handleSaveAvailability} className="med-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Manage Doctor Availability
                </h3>
                <p className="text-xs text-slate-500">
                  Configure consultation hours and slot lengths for each weekday.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Accepting Online Bookings
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pr-4">Day</th>
                    <th className="py-2.5 px-3">Available</th>
                    <th className="py-2.5 px-3">Start Time</th>
                    <th className="py-2.5 px-3">End Time</th>
                    <th className="py-2.5 pl-3">Slot Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {schedule.map((row, idx) => (
                    <tr key={row.dayOfWeek} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4 font-semibold text-slate-800">
                        {row.dayName}
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="checkbox"
                          checked={row.isActive}
                          onChange={(e) =>
                            updateDay(idx, { isActive: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="time"
                          value={row.startTime}
                          disabled={!row.isActive}
                          onChange={(e) =>
                            updateDay(idx, { startTime: e.target.value })
                          }
                          className="input-med py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="time"
                          value={row.endTime}
                          disabled={!row.isActive}
                          onChange={(e) =>
                            updateDay(idx, { endTime: e.target.value })
                          }
                          className="input-med py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                        />
                      </td>
                      <td className="py-2.5 pl-3">
                        <select
                          value={row.slotDurationMinutes}
                          disabled={!row.isActive}
                          onChange={(e) =>
                            updateDay(idx, {
                              slotDurationMinutes: Number(e.target.value),
                            })
                          }
                          className="input-med py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                        >
                          {[15, 20, 30, 45, 60].map((mins) => (
                            <option key={mins} value={mins}>
                              {mins} mins
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                disabled={savingAvail}
                className="btn-med-primary inline-flex items-center gap-2 text-xs"
              >
                <Save className="h-4 w-4" />
                {savingAvail ? "Saving Schedule..." : "Save Availability Schedule"}
              </button>
            </div>
          </form>

          {/* Recent Appointments */}
          <div className="med-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">
                Recent Appointments
              </h3>
              <Link
                to={`/admin/appointments?doctorId=${doctor._id}`}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                View All Doctor Appointments
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Patient</th>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Time</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentAppointments.map((appt) => (
                    <tr key={appt._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {appt.patient?.user?.fullName || "Unknown Patient"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatDateShort(appt.appointmentDate)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatTime12h(appt.appointmentTime)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500">
                        {appt.reason || "—"}
                      </td>
                    </tr>
                  ))}
                  {recentAppointments.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-sm text-slate-500"
                      >
                        No appointments recorded for this doctor yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
