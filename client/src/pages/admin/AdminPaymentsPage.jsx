import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateShort } from "../../utils/formatters";
import LoadingSpinner from "../../components/LoadingSpinner";

const STATUSES = ["Pending", "Paid", "Failed", "Refunded"];

export default function AdminPaymentsPage() {
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState("all");
  const [payments, setPayments] = useState([]);
  const [totalPaid, setTotalPaid] = useState(0);
  const [draftStatus, setDraftStatus] = useState({});
  const [loading, setLoading] = useState(true);

  const loadPayments = async (filter = statusFilter) => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/payments", {
        params: { status: filter },
      });
      const list = res.data.data.payments || [];
      setPayments(list);
      setTotalPaid(res.data.data.totalPaid || 0);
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
    loadPayments(statusFilter);
  }, [statusFilter]);

  const handleUpdate = async (id) => {
    try {
      const res = await apiClient.patch(`/admin/payments/${id}`, {
        status: draftStatus[id],
      });
      showToast(res.data.message, "success");
      loadPayments(statusFilter);
    } catch (err) {
      showToast(extractErrorMessage(err, "Update failed."), "danger");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Consultation Payments
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Track patient consultation payments, refunds, and revenue totals.
          </p>
        </div>
        <Link
          to="/admin/dashboard"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          Dashboard
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="med-card p-5">
          <div className="text-xs text-med-muted">Collected Revenue (Paid)</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">
            &#8377;{Number(totalPaid).toFixed(2)}
          </div>
        </div>
        <div className="med-card p-5 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-med-navy">Filter by Status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-med w-44 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="med-card p-4 sm:p-6">
        {loading ? (
          <LoadingSpinner label="Loading payments..." />
        ) : payments.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                <tr>
                  <th className="px-3 py-2.5 text-left">Payment</th>
                  <th className="px-3 py-2.5 text-left">Patient</th>
                  <th className="px-3 py-2.5 text-left">Doctor</th>
                  <th className="px-3 py-2.5 text-left">Amount</th>
                  <th className="px-3 py-2.5 text-left">Method</th>
                  <th className="px-3 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-med-border">
                {payments.map((pay) => (
                  <tr key={pay._id}>
                    <td className="px-3 py-3 text-xs font-bold text-med-primary">
                      {pay.paymentCode}
                      <div className="font-normal text-med-muted">
                        {pay.appointment?.appointmentCode} &middot;{" "}
                        {formatDateShort(pay.appointment?.appointmentDate)}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div className="font-semibold">
                        {pay.patient?.user?.fullName}
                      </div>
                      <div className="text-med-muted">
                        {pay.patient?.user?.email}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      Dr. {pay.doctor?.user?.fullName}
                    </td>
                    <td className="px-3 py-3 font-bold">
                      &#8377;{Number(pay.amount).toFixed(2)}
                    </td>
                    <td className="px-3 py-3 text-xs">{pay.paymentMethod}</td>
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
                          className="input-med py-1 px-2 text-xs w-28"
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
                          className="rounded-lg border border-med-primary px-2.5 py-1 text-xs font-semibold text-med-primary hover:bg-med-light"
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
        ) : (
          <p className="py-10 text-center text-sm text-med-muted">
            No payment records found.
          </p>
        )}
      </div>
    </div>
  );
}
