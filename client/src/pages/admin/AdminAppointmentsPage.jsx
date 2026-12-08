import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateShort, formatTime12h } from "../../utils/formatters";
import AdminLayout from "../../components/AdminLayout";
import StatusBadge from "../../components/StatusBadge";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";

const STATUSES = ["Pending", "Confirmed", "Completed", "Cancelled", "Rejected"];

export default function AdminAppointmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const [doctorId, setDoctorId] = useState(searchParams.get("doctorId") || "");
  const [dateFrom, setDateFrom] = useState(searchParams.get("dateFrom") || "");
  const [dateTo, setDateTo] = useState(searchParams.get("dateTo") || "");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [draftStatus, setDraftStatus] = useState({});
  const [loading, setLoading] = useState(true);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/appointments", {
        params: {
          q: searchParams.get("q") || undefined,
          status: searchParams.get("status") || undefined,
          doctorId: searchParams.get("doctorId") || undefined,
          dateFrom: searchParams.get("dateFrom") || undefined,
          dateTo: searchParams.get("dateTo") || undefined,
          page,
        },
      });
      const list = res.data.data.appointments || [];
      setAppointments(list);
      setDoctors(res.data.data.doctors || []);
      setPagination(res.data.data.pagination || { page: 1, pages: 1 });
      const map = {};
      for (const a of list) map[a._id] = a.status;
      setDraftStatus(map);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load appointments."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQ(searchParams.get("q") || "");
    setStatus(searchParams.get("status") || "");
    setDoctorId(searchParams.get("doctorId") || "");
    setDateFrom(searchParams.get("dateFrom") || "");
    setDateTo(searchParams.get("dateTo") || "");
    loadAppointments();
  }, [searchParams, page]);

  const handleFilter = (e) => {
    e.preventDefault();
    const next = { page: "1" };
    if (q.trim()) next.q = q.trim();
    if (status) next.status = status;
    if (doctorId) next.doctorId = doctorId;
    if (dateFrom) next.dateFrom = dateFrom;
    if (dateTo) next.dateTo = dateTo;
    setSearchParams(next);
  };

  const handleReset = () => {
    setQ("");
    setStatus("");
    setDoctorId("");
    setDateFrom("");
    setDateTo("");
    setSearchParams({});
  };

  const handleStatusChange = async (apptId, explicitStatus) => {
    const nextStatus = explicitStatus || draftStatus[apptId];
    try {
      const res = await apiClient.patch(`/admin/appointments/${apptId}/status`, {
        status: nextStatus,
      });
      showToast(res.data.message, "success");
      loadAppointments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Status update failed."), "danger");
    }
  };

  return (
    <AdminLayout
      title="Hospital Appointments"
      subtitle="Approve, reject, reschedule-track, or filter hospital appointments by date, doctor, and status."
    >
      <form onSubmit={handleFilter} className="med-card mb-6 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Search
            </label>
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input-med"
              placeholder="Code, patient, or doctor..."
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="input-med"
            >
              <option value="">All Statuses</option>
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              Doctor
            </label>
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="input-med"
            >
              <option value="">All Doctors</option>
              {doctors.map((doc) => (
                <option key={doc._id} value={doc._id}>
                  Dr. {doc.user?.fullName} ({doc.specialization?.name})
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              From Date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="input-med"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">
              To Date
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="input-med"
            />
          </div>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold hover:bg-slate-50"
          >
            Reset
          </button>
          <button type="submit" className="btn-med-primary px-5 py-2 text-xs">
            Apply Filters
          </button>
        </div>
      </form>

      <div className="med-card p-4 sm:p-6">
        {loading ? (
          <LoadingSpinner label="Loading appointments..." />
        ) : appointments.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Code</th>
                    <th className="px-3 py-2.5 text-left">Patient</th>
                    <th className="px-3 py-2.5 text-left">Doctor</th>
                    <th className="px-3 py-2.5 text-left">Date / Time</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Quick Actions &amp; Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {appointments.map((appt) => (
                    <tr key={appt._id} className="hover:bg-slate-50">
                      <td className="px-3 py-3 text-xs font-bold text-blue-700">
                        {appt.appointmentCode}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="font-semibold text-slate-900">
                          {appt.patient?.user?.fullName}
                        </div>
                        <div className="text-slate-500">{appt.patient?.user?.email}</div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="font-semibold text-slate-900">
                          Dr. {appt.doctor?.user?.fullName}
                        </div>
                        <div className="text-slate-500">
                          {appt.doctor?.specialization?.name}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {formatDateShort(appt.appointmentDate)}
                        <div className="text-slate-500">
                          {formatTime12h(appt.appointmentTime)}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {appt.status === "Pending" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusChange(appt._id, "Confirmed")
                                }
                                className="rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleStatusChange(appt._id, "Rejected")
                                }
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          <select
                            value={draftStatus[appt._id] || appt.status}
                            onChange={(e) =>
                              setDraftStatus((prev) => ({
                                ...prev,
                                [appt._id]: e.target.value,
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
                            onClick={() => handleStatusChange(appt._id)}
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
          <p className="py-12 text-center text-sm text-slate-500">
            No appointments found.
          </p>
        )}
      </div>
    </AdminLayout>
  );
}
