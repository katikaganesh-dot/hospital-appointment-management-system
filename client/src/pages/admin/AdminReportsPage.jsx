import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileSpreadsheet } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { BarChart } from "../../components/Charts";
import LoadingSpinner from "../../components/LoadingSpinner";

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

  if (loading && !report) return <LoadingSpinner label="Generating reports..." />;

  const statusSummary = report?.statusSummary || {};
  const doctorRows = report?.doctorRows || [];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Hospital Reports &amp; Analytics
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Filter appointments by date range and export records to CSV.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/admin/dashboard"
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
          >
            Dashboard
          </Link>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="btn-med-primary py-2 text-xs"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Download CSV Report
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadReports(startDate, endDate);
        }}
        className="med-card p-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-med"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold mb-1">End Date</label>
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="med-card p-5">
          <div className="text-xs text-med-muted">
            Appointments in Selected Range
          </div>
          <div className="text-2xl font-extrabold text-med-primary mt-1">
            {report?.totalInRange || 0}
          </div>
        </div>
        <div className="med-card p-5">
          <div className="text-xs text-med-muted">Completed Consultations</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">
            {statusSummary.Completed || 0}
          </div>
        </div>
        <div className="med-card p-5">
          <div className="text-xs text-med-muted">
            Completed Consultation Revenue
          </div>
          <div className="text-2xl font-extrabold text-med-navy mt-1">
            &#8377;{Number(report?.estimatedRevenue || 0).toFixed(2)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 med-card p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Status Distribution
          </h2>
          <BarChart
            labels={["Pending", "Confirmed", "Completed", "Cancelled", "Rejected"]}
            values={[
              statusSummary.Pending || 0,
              statusSummary.Confirmed || 0,
              statusSummary.Completed || 0,
              statusSummary.Cancelled || 0,
              statusSummary.Rejected || 0,
            ]}
          />
        </div>

        <div className="lg:col-span-7 med-card p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Doctor Workload Summary
          </h2>
          {doctorRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Doctor</th>
                    <th className="px-3 py-2.5 text-left">Total</th>
                    <th className="px-3 py-2.5 text-left">Pending</th>
                    <th className="px-3 py-2.5 text-left">Confirmed</th>
                    <th className="px-3 py-2.5 text-left">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {doctorRows.map((row) => (
                    <tr key={row.name}>
                      <td className="px-3 py-3">
                        <div className="font-semibold">Dr. {row.name}</div>
                        <div className="text-xs text-med-muted">
                          {row.specialization}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-bold">{row.total}</td>
                      <td className="px-3 py-3">{row.pending}</td>
                      <td className="px-3 py-3">{row.confirmed}</td>
                      <td className="px-3 py-3 font-semibold text-emerald-600">
                        {row.completed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-med-muted">
              No appointments found within this date range.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
