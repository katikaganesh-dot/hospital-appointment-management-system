import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateShort, formatTime12h } from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function DoctorAppointmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") || "all"
  );
  const [dateFilter, setDateFilter] = useState(
    searchParams.get("dateFilter") || "all"
  );
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [appointments, setAppointments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/doctor/appointments", {
        params: {
          q: searchParams.get("q") || undefined,
          status: searchParams.get("status") || "all",
          dateFilter: searchParams.get("dateFilter") || "all",
          page,
        },
      });
      setAppointments(res.data.data.appointments || []);
      setPagination(res.data.data.pagination || { page: 1, pages: 1 });
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load appointments."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQ(searchParams.get("q") || "");
    setStatusFilter(searchParams.get("status") || "all");
    setDateFilter(searchParams.get("dateFilter") || "all");
    loadAppointments();
  }, [searchParams, page]);

  const handleApply = (e) => {
    e.preventDefault();
    const next = { status: statusFilter, dateFilter, page: "1" };
    if (q.trim()) next.q = q.trim();
    setSearchParams(next);
  };

  const handleAction = async (apptId, action, code) => {
    if (action === "reject" && !window.confirm(`Reject appointment ${code}?`)) {
      return;
    }
    try {
      const res = await apiClient.patch(`/doctor/appointments/${apptId}/status`, {
        action,
      });
      showToast(res.data.message, "success");
      loadAppointments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to update status."), "danger");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Manage Appointments
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Filter requests, confirm consultations, or review appointment history.
          </p>
        </div>
        <Link
          to="/doctor/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      <form onSubmit={handleApply} className="med-card p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input-med"
              placeholder="Search patient name, code, or reason..."
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-med"
            >
              <option value="all">All Statuses</option>
              {["Pending", "Confirmed", "Completed", "Cancelled", "Rejected"].map(
                (st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                )
              )}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="input-med"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="upcoming">Upcoming</option>
              <option value="past">Past</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <button type="submit" className="btn-med-primary w-full">
              Apply
            </button>
          </div>
        </div>
      </form>

      <div className="med-card p-4 sm:p-6">
        {loading ? (
          <LoadingSpinner label="Loading appointments..." />
        ) : appointments.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Code</th>
                    <th className="px-3 py-2.5 text-left">Patient</th>
                    <th className="px-3 py-2.5 text-left">Date &amp; Time</th>
                    <th className="px-3 py-2.5 text-left">Reason</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {appointments.map((appt) => (
                    <tr key={appt._id}>
                      <td className="px-3 py-3 text-xs font-bold text-med-primary whitespace-nowrap">
                        {appt.appointmentCode}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold">
                          {appt.patient?.user?.fullName}
                        </div>
                        <div className="text-xs text-med-muted">
                          {appt.patient?.gender}, Age {appt.patient?.age}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap">
                        <div className="font-semibold">
                          {formatDateShort(appt.appointmentDate)}
                        </div>
                        <div className="text-med-muted">
                          {formatTime12h(appt.appointmentTime)}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 max-w-xs">
                        {appt.reason}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap space-x-1.5">
                        <Link
                          to={`/doctor/appointments/${appt._id}`}
                          className="inline-flex rounded-lg border border-med-primary px-2.5 py-1 text-xs font-semibold text-med-primary hover:bg-med-light"
                        >
                          View
                        </Link>
                        {appt.status === "Pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleAction(
                                  appt._id,
                                  "confirm",
                                  appt.appointmentCode
                                )
                              }
                              className="inline-flex rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleAction(
                                  appt._id,
                                  "reject",
                                  appt.appointmentCode
                                )
                              }
                              className="inline-flex rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {appt.status === "Confirmed" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleAction(
                                appt._id,
                                "complete",
                                appt.appointmentCode
                              )
                            }
                            className="inline-flex rounded-lg bg-med-primary px-2.5 py-1 text-xs font-semibold text-white hover:bg-med-dark"
                          >
                            Complete
                          </button>
                        )}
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
          <p className="py-12 text-center text-sm text-med-muted">
            No appointments matched your filters.
          </p>
        )}
      </div>
    </div>
  );
}
