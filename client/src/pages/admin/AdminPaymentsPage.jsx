import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FileSpreadsheet, Search } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateShort } from "../../utils/formatters";
import AdminLayout from "../../components/AdminLayout";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";

const STATUSES = ["Pending", "Paid", "Failed", "Refunded"];

export default function AdminPaymentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") || "all"
  );
  const [q, setQ] = useState(searchParams.get("q") || "");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [payments, setPayments] = useState([]);
  const [totalPaid, setTotalPaid] = useState(0);
  const [summary, setSummary] = useState({
    totalPaid: 0,
    totalPending: 0,
    totalRefunded: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [draftStatus, setDraftStatus] = useState({});
  const [loading, setLoading] = useState(true);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/payments", {
        params: {
          status: searchParams.get("status") || "all",
          q: searchParams.get("q") || undefined,
          page,
        },
      });
      const data = res.data.data;
      const list = data.payments || [];
      setPayments(list);
      setTotalPaid(data.totalPaid || 0);
      setSummary(
        data.summary || {
          totalPaid: data.totalPaid || 0,
          totalPending: 0,
          totalRefunded: 0,
        }
      );
      setPagination(data.pagination || { page: 1, pages: 1 });
      const map = {};
      for (const p of list) map[p._id] = p.status;
      setDraftStatus(map);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load payments."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setStatusFilter(searchParams.get("status") || "all");
    setQ(searchParams.get("q") || "");
    loadPayments();
  }, [searchParams, page]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    const next = { page: "1" };
    if (statusFilter && statusFilter !== "all") next.status = statusFilter;
    if (q.trim()) next.q = q.trim();
    setSearchParams(next);
  };

  const handleUpdate = async (id) => {
    try {
      const res = await apiClient.patch(`/admin/payments/${id}`, {
        status: draftStatus[id],
      });
      showToast(res.data.message, "success");
      loadPayments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Update failed."), "danger");
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await apiClient.get("/admin/payments/export.csv", {
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "hospital_payments_report.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      showToast(extractErrorMessage(err, "Payment CSV export failed."), "danger");
    }
  };

  return (
    <AdminLayout
      title="Consultation Payments"
      subtitle="Monitor payment settlements, refunds, and export payment reports safely."
      actions={
        <button
          type="button"
          onClick={handleExportCsv}
          className="btn-med-primary inline-flex items-center gap-1.5 py-2 text-xs"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Export Payment CSV
        </button>
      }
    >
      {/* Revenue & Status Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="med-card p-5">
          <div className="text-xs text-slate-500">Collected Revenue (Paid)</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-600">
            &#8377;{Number(summary.totalPaid ?? totalPaid).toFixed(2)}
          </div>
        </div>
        <div className="med-card p-5">
          <div className="text-xs text-slate-500">Pending Payments</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-600">
            &#8377;{Number(summary.totalPending || 0).toFixed(2)}
          </div>
        </div>
        <div className="med-card p-5">
          <div className="text-xs text-slate-500">Refunded Amount</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-700">
            &#8377;{Number(summary.totalRefunded || 0).toFixed(2)}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={handleFilterSubmit}
        className="med-card mb-6 grid gap-3 p-4 md:grid-cols-12"
      >
        <div className="relative md:col-span-6">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by payment code, patient, or doctor..."
            className="input-med pl-9"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-med"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2 md:col-span-3">
          <button type="submit" className="btn-med-primary flex-1 text-xs">
            Filter
          </button>
          <button
            type="button"
            onClick={() => {
              setQ("");
              setStatusFilter("all");
              setSearchParams({});
            }}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
          >
            Reset
          </button>
        </div>
      </form>

      {/* Payments Table */}
      <div className="med-card p-4 sm:p-6">
        {loading ? (
          <LoadingSpinner label="Loading payments..." />
        ) : payments.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Payment</th>
                    <th className="px-3 py-2.5 text-left">Patient</th>
                    <th className="px-3 py-2.5 text-left">Doctor</th>
                    <th className="px-3 py-2.5 text-left">Amount</th>
                    <th className="px-3 py-2.5 text-left">Method / Ref</th>
                    <th className="px-3 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((pay) => (
                    <tr key={pay._id} className="hover:bg-slate-50">
                      <td className="px-3 py-3 text-xs font-bold text-blue-700">
                        {pay.paymentCode}
                        <div className="font-normal text-slate-500">
                          {pay.appointment?.appointmentCode} &middot;{" "}
                          {formatDateShort(pay.appointment?.appointmentDate)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="font-semibold text-slate-900">
                          {pay.patient?.user?.fullName}
                        </div>
                        <div className="text-slate-500">
                          {pay.patient?.user?.email}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        Dr. {pay.doctor?.user?.fullName}
                      </td>
                      <td className="px-3 py-3 font-bold text-slate-900">
                        &#8377;{Number(pay.amount).toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div>{pay.paymentMethod}</div>
                        {pay.transactionRef && (
                          <div className="text-[11px] text-slate-400">
                            Ref: {pay.transactionRef}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            value={draftStatus[pay._id] || pay.status}
                            onChange={(e) =>
                              setDraftStatus((prev) => ({
                                ...prev,
                                [pay._id]: e.target.value,
                              }))
                            }
                            className="input-med w-28 px-2 py-1 text-xs"
                          >
                            {STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleUpdate(pay._id)}
                            className="rounded-lg border border-blue-300 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            Save
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              page={pagination.page}
              pages={pagination.pages}
              onPageChange={(newPage) => {
                const next = Object.fromEntries(searchParams.entries());
                next.page = String(newPage);
                setSearchParams(next);
              }}
            />
          </>
        ) : (
          <p className="py-10 text-center text-sm text-slate-500">
            No payment records found.
          </p>
        )}
      </div>
    </AdminLayout>
  );
}
