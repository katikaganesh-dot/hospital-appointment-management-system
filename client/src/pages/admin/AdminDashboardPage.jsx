import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  UserPlus,
  BarChart3,
  Users,
  Stethoscope,
  CalendarCheck2,
  Hourglass,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateShort, formatTime12h } from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import { DoughnutChart, BarChart } from "../../components/Charts";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get("/admin/dashboard")
      .then((res) => setData(res.data.data))
      .catch((err) => {
        showToast(extractErrorMessage(err, "Failed to load dashboard."), "danger");
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Loading admin dashboard..." />;

  const stats = data?.stats || {};
  const statusChart = data?.statusChart || {};
  const specLabels = data?.specLabels || [];
  const specCounts = data?.specCounts || [];
  const recent = data?.recentAppointments || [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-med-primary mb-1.5">
            Administration Portal
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Hospital Operations Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Monitor hospital metrics, manage doctors and patients, and generate reports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/admin/doctors/add" className="btn-med-primary py-2 text-xs">
            <UserPlus className="h-4 w-4" />
            Add Doctor
          </Link>
          <Link to="/admin/doctors" className="btn-med-outline py-2 text-xs">
            Doctors
          </Link>
          <Link to="/admin/patients" className="btn-med-outline py-2 text-xs">
            Patients
          </Link>
          <Link to="/admin/appointments" className="btn-med-outline py-2 text-xs">
            Appointments
          </Link>
          <Link to="/admin/specializations" className="btn-med-outline py-2 text-xs">
            Departments
          </Link>
          <Link to="/admin/payments" className="btn-med-outline py-2 text-xs">
            Payments
          </Link>
          <Link
            to="/admin/reports"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
          >
            <BarChart3 className="h-4 w-4" />
            Reports
          </Link>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Total Patients</div>
            <div className="text-2xl font-extrabold text-med-primary mt-0.5">
              {stats.totalPatients || 0}
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-blue-50 text-med-primary flex items-center justify-center">
            <Users className="h-5 w-5" />
          </span>
        </div>

        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Total Doctors</div>
            <div className="text-2xl font-extrabold text-sky-600 mt-0.5">
              {stats.totalDoctors || 0}
            </div>
            <div className="text-[11px] text-med-muted">
              {stats.activeDoctors || 0} active
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
            <Stethoscope className="h-5 w-5" />
          </span>
        </div>

        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Total Appointments</div>
            <div className="text-2xl font-extrabold text-med-navy mt-0.5">
              {stats.totalAppointments || 0}
            </div>
            <div className="text-[11px] text-med-muted">
              {stats.completedAppointments || 0} completed
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CalendarCheck2 className="h-5 w-5" />
          </span>
        </div>

        <div className="med-card p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-med-muted">Pending Approvals</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-0.5">
              {stats.pendingAppointments || 0}
            </div>
            <div className="text-[11px] text-med-muted">
              {stats.confirmedAppointments || 0} confirmed
            </div>
          </div>
          <span className="h-11 w-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Hourglass className="h-5 w-5" />
          </span>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 med-card p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Appointments by Status
          </h2>
          <DoughnutChart data={statusChart} />
        </div>
        <div className="lg:col-span-7 med-card p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Appointments by Specialization
          </h2>
          <BarChart labels={specLabels} values={specCounts} />
        </div>
      </div>

      {/* Recent Appointments */}
      <div className="med-card p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-med-navy">Recent Appointments</h2>
          <Link
            to="/admin/appointments"
            className="text-xs font-semibold text-med-primary hover:underline"
          >
            Manage All Appointments
          </Link>
        </div>

        {recent.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                <tr>
                  <th className="px-3 py-2.5 text-left">Code</th>
                  <th className="px-3 py-2.5 text-left">Patient</th>
                  <th className="px-3 py-2.5 text-left">Doctor</th>
                  <th className="px-3 py-2.5 text-left">Date &amp; Time</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-med-border">
                {recent.map((appt) => (
                  <tr key={appt._id}>
                    <td className="px-3 py-3 text-xs font-bold text-med-primary">
                      {appt.appointmentCode}
                    </td>
                    <td className="px-3 py-3">{appt.patient?.user?.fullName}</td>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-med-muted">No appointments recorded yet.</p>
        )}
      </div>
    </div>
  );
}
