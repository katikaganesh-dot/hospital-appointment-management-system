import { useEffect, useState } from "react";
import { FileSpreadsheet, Users, CheckCircle2, IndianRupee, Activity } from "lucide-react";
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
import LoadingSpinner from "../../components/LoadingSpinner";

const GENDER_COLORS = ["#2563eb", "#ec4899", "#8b5cf6", "#64748b"];

export default function AdminReportsPage() {
  const { showToast } = useToast();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReports = async (sDate, eDate) => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/reports", {
        params: {
          startDate: sDate || undefined,
          endDate: eDate || undefined,
        },
      });
      const d = res.data.data;
      setReport(d);
      setStartDate(d.startDate);
      setEndDate(d.endDate);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load reports."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleDownloadCsv = async () => {
    try {
      const res = await apiClient.get("/admin/reports/export.csv", {
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "hospital_appointments_report.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(extractErrorMessage(err, "CSV export failed."), "danger");
    }
  };

  const statusSummary = report?.statusSummary || {};
  const doctorRows = report?.doctorRows || [];
  const appointmentTrends = report?.appointmentTrends || [];
  const patientStats = report?.patientStats || {
    totalPatients: 0,
    activePatients: 0,
    genderBreakdown: [],
  };

  const statusChartData = [
    { name: "Pending", count: statusSummary.Pending || 0 },
    { name: "Confirmed", count: statusSummary.Confirmed || 0 },
    { name: "Completed", count: statusSummary.Completed || 0 },
    { name: "Cancelled", count: statusSummary.Cancelled || 0 },
    { name: "Rejected", count: statusSummary.Rejected || 0 },
  ];

  return (
    <AdminLayout
      title="Hospital Reports & Analytics"
      subtitle="Patient statistics, appointment trends, doctor performance, and real payment revenue."
      actions={
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="btn-med-primary inline-flex items-center gap-1.5 py-2 text-xs"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Download CSV Report
        </button>
      }
    >
      {loading && !report ? (
        <LoadingSpinner label="Generating hospital analytics..." />
      ) : (
        <div className="space-y-6">
          {/* Date Range Filter */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadReports(startDate, endDate);
            }}
            className="med-card p-4"
          >
            <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="input-med"
                />
              </div>
              <div className="md:col-span-4">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="input-med"
                />
              </div>
              <div className="md:col-span-4">
                <button type="submit" className="btn-med-primary w-full">
                  Generate Report
                </button>
              </div>
            </div>
          </form>

          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="med-card p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Appointments in Range</span>
                <Activity className="h-4 w-4 text-blue-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {report?.totalInRange || 0}
              </div>
            </div>

            <div className="med-card p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Completed Consultations</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-emerald-600">
                {statusSummary.Completed || 0}
              </div>
            </div>

            <div className="med-card p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Actual Paid Revenue</span>
                <IndianRupee className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                &#8377;{Number(report?.actualPaidRevenue || 0).toFixed(2)}
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Est. w/ completed fees: &#8377;
                {Number(report?.estimatedRevenue || 0).toFixed(2)}
              </p>
            </div>

            <div className="med-card p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Registered Patients</span>
                <Users className="h-4 w-4 text-indigo-600" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-slate-900">
                {patientStats.totalPatients}
              </div>
              <p className="mt-1 text-[11px] text-emerald-600">
                {patientStats.activePatients} active accounts
              </p>
            </div>
          </div>

          {/* Appointment & Revenue Trend Chart */}
          <div className="med-card p-6">
            <h2 className="mb-1 text-base font-bold text-slate-900">
              Appointment &amp; Revenue Trends ({startDate} to {endDate})
            </h2>
            <p className="mb-4 text-xs text-slate-500">
              Daily booking volume compared with settled consultation revenue
            </p>
            {appointmentTrends.length > 0 ? (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={appointmentTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Area
                      yAxisId="left"
                      type="monotone"
                      dataKey="appointments"
                      name="Appointments"
                      stroke="#2563eb"
                      fill="#bfdbfe"
                      strokeWidth={2}
                    />
                    <Area
                      yAxisId="right"
                      type="monotone"
                      dataKey="revenue"
                      name="Paid Revenue (₹)"
                      stroke="#10b981"
                      fill="#a7f3d0"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-slate-400">
                No appointments found inside the selected date window.
              </p>
            )}
          </div>

          {/* Status Bar Chart & Patient Demographics Pie */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="med-card p-6 lg:col-span-7">
              <h2 className="mb-4 text-base font-bold text-slate-900">
                Appointment Status Breakdown
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar
                      dataKey="count"
                      name="Appointments"
                      fill="#2563eb"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="med-card p-6 lg:col-span-5">
              <h2 className="mb-4 text-base font-bold text-slate-900">
                Patient Gender Distribution
              </h2>
              {patientStats.genderBreakdown?.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={patientStats.genderBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        innerRadius={45}
                        outerRadius={80}
                      >
                        {patientStats.genderBreakdown.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={GENDER_COLORS[idx % GENDER_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-14 text-center text-sm text-slate-400">
                  No patient demographic records yet.
                </p>
              )}
            </div>
          </div>

          {/* Doctor Performance Metrics */}
          <div className="med-card p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              Doctor Performance Metrics
            </h2>
            {doctorRows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5 text-left">Doctor</th>
                      <th className="px-3 py-2.5 text-left">Total</th>
                      <th className="px-3 py-2.5 text-left">Pending</th>
                      <th className="px-3 py-2.5 text-left">Confirmed</th>
                      <th className="px-3 py-2.5 text-left">Completed</th>
                      <th className="px-3 py-2.5 text-left">Completion Rate</th>
                      <th className="px-3 py-2.5 text-left">Paid Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {doctorRows.map((row) => (
                      <tr key={row.name} className="hover:bg-slate-50">
                        <td className="px-3 py-3">
                          <div className="font-semibold text-slate-900">
                            Dr. {row.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {row.specialization}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-bold">{row.total}</td>
                        <td className="px-3 py-3">{row.pending}</td>
                        <td className="px-3 py-3">{row.confirmed}</td>
                        <td className="px-3 py-3 font-semibold text-emerald-600">
                          {row.completed}
                        </td>
                        <td className="px-3 py-3">
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                            {row.completionRate ?? 0}%
                          </span>
                        </td>
                        <td className="px-3 py-3 font-semibold text-slate-800">
                          &#8377;{Number(row.paidRevenue || 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No appointments found within this date range.
              </p>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
