import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import AdminLayout from "../../components/AdminLayout";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export default function AdminPatientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [gender, setGender] = useState(searchParams.get("gender") || "");
  const [bloodGroup, setBloodGroup] = useState(searchParams.get("bloodGroup") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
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
          gender: searchParams.get("gender") || undefined,
          bloodGroup: searchParams.get("bloodGroup") || undefined,
          status: searchParams.get("status") || undefined,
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
    setGender(searchParams.get("gender") || "");
    setBloodGroup(searchParams.get("bloodGroup") || "");
    setStatus(searchParams.get("status") || "");
    loadPatients();
  }, [searchParams, page]);

  const handleFilter = (e) => {
    e.preventDefault();
    const next = { page: "1" };
    if (q.trim()) next.q = q.trim();
    if (gender) next.gender = gender;
    if (bloodGroup) next.bloodGroup = bloodGroup;
    if (status) next.status = status;
    setSearchParams(next);
  };

  const handleReset = () => {
    setQ("");
    setGender("");
    setBloodGroup("");
    setStatus("");
    setSearchParams({});
  };

  const handleToggle = async (patientId) => {
    try {
      const res = await apiClient.patch(`/admin/patients/${patientId}/toggle-status`);
      showToast(res.data.message, "success");
      loadPatients();
    } catch (err) {
      showToast(extractErrorMessage(err, "Update failed."), "danger");
    }
  };

  return (
    <AdminLayout
      title="Manage Patients"
      subtitle="Search, filter, inspect patient records, or manage patient portal access."
    >
      <form onSubmit={handleFilter} className="med-card mb-6 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input-med"
              placeholder="Search patient name, email, or phone..."
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="input-med"
            >
              <option value="">All Genders</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="input-med"
            >
              <option value="">All Blood Groups</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="input-med"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Deactivated</option>
            </select>
          </div>
          <div className="flex gap-2 md:col-span-2">
            <button type="submit" className="btn-med-primary flex-1 px-3 text-xs">
              Filter
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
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
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Patient</th>
                    <th className="px-3 py-2.5 text-left">Contact</th>
                    <th className="px-3 py-2.5 text-left">Gender / Age</th>
                    <th className="px-3 py-2.5 text-left">Blood Group</th>
                    <th className="px-3 py-2.5 text-left">Account</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {patients.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50">
                      <td className="px-3 py-3 font-semibold text-slate-900">
                        {p.user?.fullName}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div>{p.user?.email}</div>
                        <div className="text-slate-500">{p.user?.phone}</div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {p.gender} &middot; {p.age} yrs
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold">
                        {p.bloodGroup || "—"}
                      </td>
                      <td className="px-3 py-3">
                        {p.user?.isActive ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            Deactivated
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right space-x-1.5">
                        <Link
                          to={`/admin/patients/${p._id}`}
                          className="inline-flex rounded-lg border border-blue-200 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          View Profile
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleToggle(p._id)}
                          className="inline-flex rounded-lg border border-amber-300 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                        >
                          {p.user?.isActive ? "Deactivate" : "Activate"}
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
          <p className="py-12 text-center text-sm text-slate-500">
            No patients found.
          </p>
        )}
      </div>
    </AdminLayout>
  );
}
