import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function AdminPatientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [patients, setPatients] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);

  const loadPatients = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/patients", {
        params: {
          q: searchParams.get("q") || undefined,
          page,
        },
      });
      setPatients(res.data.data.patients || []);
      setPagination(res.data.data.pagination || { page: 1, pages: 1 });
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load patients."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQ(searchParams.get("q") || "");
    loadPatients();
  }, [searchParams, page]);

  const handleToggle = async (patientId) => {
    try {
      const res = await apiClient.patch(`/admin/patients/${patientId}/toggle-status`);
      showToast(res.data.message, "success");
      loadPatients();
    } catch (err) {
      showToast(extractErrorMessage(err, "Action failed."), "danger");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Registered Patients
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            View patient records, appointment counts, and account status.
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
          const next = { page: "1" };
          if (q.trim()) next.q = q.trim();
          setSearchParams(next);
        }}
        className="med-card p-4 mb-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-9">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input-med"
              placeholder="Search patient name, email, or phone..."
            />
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button type="submit" className="btn-med-primary flex-1">
              Search
            </button>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setSearchParams({});
              }}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Reset
            </button>
          </div>
        </div>
      </form>

      <div className="med-card p-4 sm:p-6">
        {loading ? (
          <LoadingSpinner label="Loading patients..." />
        ) : patients.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Patient</th>
                    <th className="px-3 py-2.5 text-left">Demographics</th>
                    <th className="px-3 py-2.5 text-left">Address</th>
                    <th className="px-3 py-2.5 text-left">Appointments</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {patients.map((pat) => (
                    <tr key={pat._id}>
                      <td className="px-3 py-3">
                        <div className="font-semibold">{pat.user?.fullName}</div>
                        <div className="text-xs text-med-muted">
                          {pat.user?.email} &middot; {pat.user?.phone}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {pat.gender}, Age {pat.age}
                        {pat.bloodGroup && (
                          <span className="ml-1.5 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 font-semibold text-rose-700">
                            {pat.bloodGroup}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs text-med-muted max-w-xs">
                        {pat.address}
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-med-primary">
                          {pat.appointmentCount || 0}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {pat.user?.isActive ? (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            Deactivated
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap space-x-1.5">
                        <Link
                          to={`/admin/patients/${pat._id}`}
                          className="inline-flex rounded-lg border border-med-primary px-2.5 py-1 text-xs font-semibold text-med-primary hover:bg-med-light"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleToggle(pat._id)}
                          className="inline-flex rounded-lg border border-amber-300 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                        >
                          {pat.user?.isActive ? "Deactivate" : "Activate"}
                        </button>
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
            No patients found.
          </p>
        )}
      </div>
    </div>
  );
}
