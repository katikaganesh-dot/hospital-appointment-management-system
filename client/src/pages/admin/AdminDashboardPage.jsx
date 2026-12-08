import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Stethoscope,
  CalendarCheck2,
  Clock,
  CheckCircle2,
  Building2,
  IndianRupee,
  UserPlus,
  BarChart3,
  CreditCard,
  ShieldCheck,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import AdminLayout from "../../components/AdminLayout";
import StatusBadge from "../../components/StatusBadge";
import LoadingSpinner from "../../components/LoadingSpinner";
import { formatDateShort, formatTime12h } from "../../utils/formatters";

const STATUS_COLORS = {
  Pending: "#f59e0b",
  Confirmed: "#0284c7",
  Completed: "#10b981",
  Cancelled: "#64748b",
  Rejected: "#ef4444",
};

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiClient.get("/admin/dashboard");
        setData(res.data.data);
      } catch (err) {
        showToast(extractErrorMessage(err, "Unable to load admin dashboard."), "danger");
      } finally {
        setLoading(false);
      }
    })();
  }, [showToast]);

  const stats = data?.stats || {};
  const statusChartData = Object.entries(data?.statusChart || {}).map(
    ([name, value]) => ({
      name,
      value,
      color: STATUS_COLORS[name] || "#2563eb",
    })
  );
  const appointmentTrends = data?.appointmentTrends || [];
  const revenueTrends = data?.revenueTrends || [];
  const departmentChart = data?.departmentChart || [];
  const doctorPerformance = data?.doctorPerformance || [];
  const recent = data?.recentAppointments || [];

  return (
    <AdminLayout
      title="Hospital Admin Dashboard"
      subtitle="Real-time hospital operations, appointments, revenue, and clinical performance."
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/doctors/add"
            className="btn-med-primary inline-flex items-center gap-1.5 py-2 text-xs"
          >
            <UserPlus className="h-4 w-4" />
            Add Doctor
          </Link>
          <Link
            to="/admin/reports"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BarChart3 className="h-4 w-4 text-blue-600" />
            Reports &amp; Analytics
          </Link>
        </div>
      }
    >
      {loading ? (
        <LoadingSpinner label="Loading hospital telemetry..." />
      ) : (
        <div className="space-y-6">
          {/* Primary KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="med-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Total Patients
                </span>
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {stats.totalPatients || 0}
              </div>
              <Link
                to="/admin/patients"
                className="mt-2 inline-block text-xs font-medium text-blue-600 hover:underline"
              >
                Manage Patients →
              </Link>
            </div>

            <div className="med-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Total Doctors
                </span>
                <Stethoscope className="h-5 w-5 text-sky-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {stats.totalDoctors || 0}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs">
                <span className="text-emerald-600">
                  {stats.activeDoctors || 0} active
                </span>
                <Link
                  to="/admin/doctors"
                  className="font-medium text-blue-600 hover:underline"
                >
                  Directory →
                </Link>
              </div>
            </div>

            <div className="med-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Total Appointments
                </span>
                <CalendarCheck2 className="h-5 w-5 text-indigo-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {stats.totalAppointments || 0}
              </div>
              <div className="mt-1 flex items-center justify-between text-xs">
                <span className="text-amber-600">
                  {stats.pendingAppointments || 0} pending
                </span>
                <Link
                  to="/admin/appointments"
                  className="font-medium text-blue-600 hover:underline"
                >
                  Manage →
                </Link>
              </div>
            </div>

            <div className="med-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Paid Revenue
                </span>
                <IndianRupee className="h-5 w-5 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-emerald-700">
                &#8377;{Number(stats.totalPaidRevenue || 0).toFixed(2)}
              </div>
              <Link
                to="/admin/payments"
                className="mt-2 inline-block text-xs font-medium text-blue-600 hover:underline"
              >
                Payment Ledger →
              </Link>
            </div>
          </div>

          {/* Secondary Operational KPI Strip */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="med-card flex items-center gap-3 p-4">
              <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Pending Approvals</p>
                <p className="text-lg font-bold text-slate-900">
                  {stats.pendingAppointments || 0}
                </p>
              </div>
            </div>
            <div className="med-card flex items-center gap-3 p-4">
              <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Completed Visits</p>
                <p className="text-lg font-bold text-slate-900">
                  {stats.completedAppointments || 0}
                </p>
              </div>
            </div>
            <div className="med-card flex items-center gap-3 p-4">
              <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Departments</p>
                <p className="text-lg font-bold text-slate-900">
                  {stats.departmentsCount ?? stats.specializationsCount ?? 0}
                </p>
              </div>
            </div>
            <Link
              to="/admin/users"
              className="med-card flex items-center gap-3 p-4 transition hover:border-blue-300"
            >
              <div className="rounded-xl bg-purple-50 p-2.5 text-purple-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Role Access</p>
                <p className="text-sm font-bold text-blue-700">
                  Manage Users →
                </p>
              </div>
            </Link>
          </div>

          {/* Quick Navigation Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Appointments", to: "/admin/appointments", Icon: CalendarCheck2 },
              { label: "Doctors", to: "/admin/doctors", Icon: Stethoscope },
              { label: "Patients", to: "/admin/patients", Icon: Users },
              { label: "Departments", to: "/admin/specializations", Icon: Building2 },
              { label: "Payments", to: "/admin/payments", Icon: CreditCard },
              { label: "Reports", to: "/admin/reports", Icon: BarChart3 },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="med-card flex items-center justify-center gap-2 p-3 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700"
              >
                <item.Icon className="h-4 w-4 text-blue-600" />
                <span>{item.label}</span>
              </Link>
            ))}
          </div>

          {/* Recharts Row 1: Appointment Trends & Status Distribution */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="med-card p-6 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Appointment Volume Trends
                  </h2>
                  <p className="text-xs text-slate-500">
                    Total, completed, and pending appointments by date
                  </p>
                </div>
              </div>
              {appointmentTrends.length > 0 ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={appointmentTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Area
                        type="monotone"
                        dataKey="total"
                        name="Total"
                        stroke="#2563eb"
                        fill="#bfdbfe"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="completed"
                        name="Completed"
                        stroke="#10b981"
                        fill="#a7f3d0"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-16 text-center text-sm text-slate-400">
                  No appointment trend data available yet.
                </p>
              )}
            </div>

            <div className="med-card p-6 lg:col-span-5">
              <h2 className="mb-1 text-base font-bold text-slate-900">
                Appointments by Status
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Current workflow distribution across all records
              </p>
              {statusChartData.some((d) => d.value > 0) ? (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusChartData.filter((d) => d.value > 0)}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={52}
                        outerRadius={86}
                        paddingAngle={3}
                      >
                        {statusChartData
                          .filter((d) => d.value > 0)
                          .map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-16 text-center text-sm text-slate-400">
                  No appointment status data available yet.
                </p>
              )}
            </div>
          </div>

          {/* Recharts Row 2: Department Load & Revenue Trends */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="med-card p-6">
              <h2 className="mb-1 text-base font-bold text-slate-900">
                Appointments by Department
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Consultation volume across active clinical departments
              </p>
              {departmentChart.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={departmentChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar
                        dataKey="appointments"
                        name="Appointments"
                        fill="#0284c7"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-14 text-center text-sm text-slate-400">
                  No departments configured yet.
                </p>
              )}
            </div>

            <div className="med-card p-6">
              <h2 className="mb-1 text-base font-bold text-slate-900">
                Paid Revenue Timeline
              </h2>
              <p className="mb-4 text-xs text-slate-500">
                Actual settled payments collected from patient consultations
              </p>
              {revenueTrends.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val) => [`₹${Number(val).toFixed(2)}`, "Revenue"]} />
                      <Bar
                        dataKey="revenue"
                        name="Paid Revenue (₹)"
                        fill="#10b981"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-14 text-center text-sm text-slate-400">
                  No paid payment records recorded yet.
                </p>
              )}
            </div>
          </div>

          {/* Top Doctor Performance */}
          <div className="med-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Top Doctor Performance
                </h2>
                <p className="text-xs text-slate-500">
                  Appointments handled, completed visits, and settled revenue
                </p>
              </div>
              <Link
                to="/admin/doctors"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                All Doctors →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Doctor</th>
                    <th className="px-4 py-2.5 text-left">Department</th>
                    <th className="px-4 py-2.5 text-left">Total</th>
                    <th className="px-4 py-2.5 text-left">Completed</th>
                    <th className="px-4 py-2.5 text-left">Paid Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doctorPerformance.map((doc) => (
                    <tr key={doc.doctorId} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        <Link
                          to={`/admin/doctors/${doc.doctorId}`}
                          className="hover:text-blue-600 hover:underline"
                        >
                          Dr. {doc.name}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {doc.department}
                      </td>
                      <td className="px-4 py-2.5 font-semibold">
                        {doc.totalAppointments}
                      </td>
                      <td className="px-4 py-2.5 text-emerald-700">
                        {doc.completedAppointments}
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-800">
                        &#8377;{Number(doc.revenue || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  {doctorPerformance.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 text-center text-xs text-slate-400"
                      >
                        No doctor performance metrics yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Appointments */}
          <div className="med-card p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                Recent Hospital Appointments
              </h2>
              <Link
                to="/admin/appointments"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                View All Appointments →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 text-left">Patient</th>
                    <th className="px-4 py-2.5 text-left">Doctor</th>
                    <th className="px-4 py-2.5 text-left">Date</th>
                    <th className="px-4 py-2.5 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent.map((a) => (
                    <tr key={a._id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {a.patient?.user?.fullName || "Patient"}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        Dr. {a.doctor?.user?.fullName || "Doctor"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">
                        {formatDateShort(a.appointmentDate)} ·{" "}
                        {formatTime12h(a.appointmentTime)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={a.status} />
                      </td>
                    </tr>
                  ))}
                  {recent.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-8 text-center text-xs text-slate-400"
                      >
                        No appointments found.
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
