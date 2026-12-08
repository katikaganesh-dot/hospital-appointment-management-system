import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { UserPlus } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import DoctorAvatar from "../../components/DoctorAvatar";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";
import AdminLayout from "../../components/AdminLayout";

export default function AdminDoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [specId, setSpecId] = useState(searchParams.get("specializationId") || "");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [doctors, setDoctors] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);

  const loadDoctors = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/doctors", {
        params: {
          q: searchParams.get("q") || undefined,
          specializationId: searchParams.get("specializationId") || undefined,
          page,
        },
      });
      setDoctors(res.data.data.doctors || []);
      setSpecializations(res.data.data.specializations || []);
      setPagination(res.data.data.pagination || { page: 1, pages: 1 });
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load doctors."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQ(searchParams.get("q") || "");
    setSpecId(searchParams.get("specializationId") || "");
    loadDoctors();
  }, [searchParams, page]);

  const handleSearch = (e) => {
    e.preventDefault();
    const next = { page: "1" };
    if (q.trim()) next.q = q.trim();
    if (specId) next.specializationId = specId;
    setSearchParams(next);
  };

  const handleToggle = async (docId) => {
    try {
      const res = await apiClient.patch(`/admin/doctors/${docId}/toggle-status`);
      showToast(res.data.message, "success");
      loadDoctors();
    } catch (err) {
      showToast(extractErrorMessage(err, "Action failed."), "danger");
    }
  };

  const handleDelete = async (doc) => {
    if (
      !window.confirm(
        `Permanently delete Dr. ${doc.user?.fullName} and all their appointments?`
      )
    ) {
      return;
    }
    try {
      const res = await apiClient.delete(`/admin/doctors/${doc._id}`);
      showToast(res.data.message, "success");
      loadDoctors();
    } catch (err) {
      const msg = extractErrorMessage(err, "Delete failed.");
      if (err?.response?.status === 400 && msg.toLowerCase().includes("active")) {
        if (
          window.confirm(
            `${msg}\n\nDo you want to FORCE delete Dr. ${doc.user?.fullName} anyway?`
          )
        ) {
          try {
            const forceRes = await apiClient.delete(
              `/admin/doctors/${doc._id}?force=true`
            );
            showToast(forceRes.data.message, "success");
            loadDoctors();
            return;
          } catch (forceErr) {
            showToast(extractErrorMessage(forceErr, "Delete failed."), "danger");
            return;
          }
        }
      }
      showToast(msg, "danger");
    }
  };

  return (
    <AdminLayout
      title="Manage Doctors"
      subtitle="Add specialists, inspect profiles & schedules, or manage availability."
      actions={
        <Link to="/admin/doctors/add" className="btn-med-primary py-2 text-xs">
          <UserPlus className="h-4 w-4" />
          Add Doctor
        </Link>
      }
    >

      <form onSubmit={handleSearch} className="med-card p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input-med"
              placeholder="Search doctor name, email, or specialization..."
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={specId}
              onChange={(e) => setSpecId(e.target.value)}
              className="input-med"
            >
              <option value="">All Specializations</option>
              {specializations.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button type="submit" className="btn-med-primary flex-1">
              Search
            </button>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setSpecId("");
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
          <LoadingSpinner label="Loading doctors..." />
        ) : doctors.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Doctor</th>
                    <th className="px-3 py-2.5 text-left">Specialization</th>
                    <th className="px-3 py-2.5 text-left">Experience / Fee</th>
                    <th className="px-3 py-2.5 text-left">Account Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {doctors.map((doc) => (
                    <tr key={doc._id}>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <DoctorAvatar
                            src={doc.profilePhoto}
                            alt={`Dr. ${doc.user?.fullName}`}
                            size="sm"
                          />
                          <div>
                            <div className="font-semibold">
                              Dr. {doc.user?.fullName}
                            </div>
                            <div className="text-xs text-med-muted">
                              {doc.user?.email} &middot; {doc.user?.phone}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-med-primary">
                          {doc.specialization?.name}
                        </span>
                        <div className="text-xs text-med-muted mt-1">
                          {doc.qualification}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div>{doc.experienceYears} yrs experience</div>
                        <div className="font-semibold">
                          &#8377;{Number(doc.consultationFee).toFixed(2)}
                        </div>
                      </td>
                      <td className="px-3 py-3 space-x-1">
                        {doc.user?.isActive ? (
                          <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <span className="inline-block rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            Deactivated
                          </span>
                        )}
                        {doc.isAvailable && (
                          <span className="inline-block rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                            Bookable
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap space-x-1.5">
                        <Link
                          to={`/admin/doctors/${doc._id}`}
                          className="inline-flex rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Profile
                        </Link>
                        <Link
                          to={`/admin/doctors/${doc._id}/edit`}
                          className="inline-flex rounded-lg border border-med-primary px-2.5 py-1 text-xs font-semibold text-med-primary hover:bg-med-light"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleToggle(doc._id)}
                          className="inline-flex rounded-lg border border-amber-300 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                        >
                          {doc.user?.isActive ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          className="inline-flex rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Delete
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
            No doctors found.
          </p>
        )}
      </div>
    </AdminLayout>
  );
}
