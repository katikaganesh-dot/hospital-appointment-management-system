import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarPlus, Receipt, CalendarX } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateShort, formatTime12h } from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";

const FILTER_TABS = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "Pending", label: "Pending" },
  { key: "Confirmed", label: "Confirmed" },
  { key: "Completed", label: "Completed" },
  { key: "Cancelled", label: "Cancelled" },
  { key: "Rejected", label: "Rejected" },
];

export default function PatientAppointmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const statusFilter = searchParams.get("status") || "all";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [appointments, setAppointments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);

  const loadAppointments = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/patient/appointments", {
        params: { status: statusFilter, page },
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
    loadAppointments();
  }, [statusFilter, page]);

  const handleCancel = async (appt) => {
    if (
      !window.confirm(
        `Are you sure you want to cancel appointment ${appt.appointmentCode}?`
      )
    ) {
      return;
    }
    try {
      const res = await apiClient.patch(`/patient/appointments/${appt._id}/cancel`);
      showToast(res.data.message, "success");
      loadAppointments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to cancel appointment."), "danger");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            My Appointments
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            View upcoming visits, historical consultations, and downloadable receipts.
          </p>
        </div>
        <Link to="/patient/doctors" className="btn-med-primary">
          <CalendarPlus className="h-4 w-4" />
          Book Appointment
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSearchParams({ status: tab.key, page: "1" })}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              statusFilter === tab.key
                ? "bg-med-primary text-white shadow-sm"
                : "bg-white border border-med-primary text-med-primary hover:bg-med-light"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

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
                    <th className="px-3 py-2.5 text-left">Doctor &amp; Department</th>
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
                      <td className="px-3 py-3 text-xs text-slate-600 max-w-xs">
                        {appt.reason}
                        {appt.doctorNotes && (
                          <div className="mt-1 text-med-primary">
                            <strong>Note:</strong> {appt.doctorNotes}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap space-x-1.5">
                        <Link
                          to={`/patient/appointments/${appt._id}/receipt`}
                          className="inline-flex items-center gap-1 rounded-lg border border-med-primary px-2.5 py-1 text-xs font-semibold text-med-primary hover:bg-med-light"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          Receipt
                        </Link>
                        {(appt.status === "Pending" ||
                          appt.status === "Confirmed") && (
                          <button
                            type="button"
                            onClick={() => handleCancel(appt)}
                            className="inline-flex items-center rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            Cancel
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
              onPageChange={(newPage) =>
                setSearchParams({ status: statusFilter, page: String(newPage) })
              }
            />
          </>
        ) : (
          <div className="py-12 text-center text-med-muted">
            <CalendarX className="h-10 w-10 mx-auto mb-2 opacity-70" />
            <p className="text-sm">No appointments found in this category.</p>
          </div>
        )}
      </div>
    </div>
  );
}
