import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateShort, formatTime12h } from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";

const STATUSES = ["Pending", "Confirmed", "Completed", "Cancelled", "Rejected"];

export default function AdminAppointmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [statusFilter, setStatusFilter] = useState(
    searchParams.get("status") || "all"
  );
  const [doctorId, setDoctorId] = useState(searchParams.get("doctorId") || "");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [draftStatus, setDraftStatus] = useState({});
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/appointments", {
        params: {
          q: searchParams.get("q") || undefined,
          status: searchParams.get("status") || "all",
          doctorId: searchParams.get("doctorId") || undefined,
          page,
        },
      });
      const appts = res.data.data.appointments || [];
      setAppointments(appts);
      setDoctors(res.data.data.doctors || []);
      setPagination(res.data.data.pagination || { page: 1, pages: 1 });
      const initialDrafts = {};
      for (const a of appts) initialDrafts[a._id] = a.status;
      setDraftStatus(initialDrafts);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load appointments."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQ(searchParams.get("q") || "");
    setStatusFilter(searchParams.get("status") || "all");
    setDoctorId(searchParams.get("doctorId") || "");
    loadAppointments();
  }, [searchParams, page]);

  const handleSaveStatus = async (apptId) => {
    try {
      const res = await apiClient.patch(`/admin/appointments/${apptId}/status`, {
        status: draftStatus[apptId],
      });
      showToast(res.data.message, "success");
      loadAppointments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Update failed."), "danger");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            All Hospital Appointments
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Filter and manage appointment statuses across all departments.
          </p>
        </div>
        <Link
          to="/admin/dashboard"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          Dashboard
        </Link>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const next = { status: statusFilter, page: "1" };
          if (q.trim()) next.q = q.trim();
          if (doctorId) next.doctorId = doctorId;
          setSearchParams(next);
        }}
        className="med-card p-4 mb-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input-med"
              placeholder="Code, patient name, or doctor name..."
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
          <div className="md:col-span-3">
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="input-med"
            >
              <option value="">All Doctors</option>
              {doctors.map((d) => (
                <option key={d._id} value={d._id}>
                  Dr. {d.user?.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <button type="submit" className="btn-med-primary w-full">
              Filter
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
                    <th className="px-3 py-2.5 text-left">Doctor</th>
                    <th className="px-3 py-2.5 text-left">Date &amp; Time</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Update Status</th>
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
                          {appt.patient?.user?.phone}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold">
                          Dr. {appt.doctor?.user?.fullName}
                        </div>
                        <div className="text-xs text-med-muted">
                          {appt.doctor?.specialization?.name}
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
                      <td className="px-3 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            value={draftStatus[appt._id] || appt.status}
                            onChange={(e) =>
                              setDraftStatus((prev) => ({
                                ...prev,
                                [appt._id]: e.target.value,
                              }))
                            }
                            className="input-med py-1 px-2 text-xs w-32"
                          >
                            {STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleSaveStatus(appt._id)}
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
