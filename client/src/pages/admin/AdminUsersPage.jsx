import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ShieldPlus, X, Search } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import AdminLayout from "../../components/AdminLayout";
import StatusBadge from "../../components/StatusBadge";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";
import { formatDateShort } from "../../utils/formatters";

const ROLE_STYLES = {
  admin: "bg-purple-50 text-purple-700 border-purple-200",
  doctor: "bg-blue-50 text-blue-700 border-blue-200",
  patient: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [role, setRole] = useState(searchParams.get("role") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [users, setUsers] = useState([]);
  const [roleCounts, setRoleCounts] = useState({
    admin: 0,
    doctor: 0,
    patient: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
  });

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/users", {
        params: {
          q: searchParams.get("q") || undefined,
          role: searchParams.get("role") || undefined,
          status: searchParams.get("status") || undefined,
          page,
        },
      });
      const data = res.data.data;
      setUsers(data.users || []);
      setRoleCounts(data.roleCounts || { admin: 0, doctor: 0, patient: 0 });
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load users."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQ(searchParams.get("q") || "");
    setRole(searchParams.get("role") || "");
    setStatus(searchParams.get("status") || "");
    loadUsers();
  }, [searchParams, page]);

  const handleFilter = (e) => {
    e.preventDefault();
    const next = { page: "1" };
    if (q.trim()) next.q = q.trim();
    if (role) next.role = role;
    if (status) next.status = status;
    setSearchParams(next);
  };

  const handleToggleStatus = async (targetUser) => {
    try {
      const res = await apiClient.patch(
        `/admin/users/${targetUser._id}/toggle-status`
      );
      showToast(res.data.message, "success");
      loadUsers();
    } catch (err) {
      showToast(extractErrorMessage(err, "Could not update user status."), "danger");
    }
  };

  const handleRoleChange = async (targetUser, nextRole) => {
    if (nextRole === targetUser.role) return;
    if (
      !window.confirm(
        `Change ${targetUser.fullName}'s role from ${targetUser.role} to ${nextRole}?`
      )
    ) {
      return;
    }
    try {
      const res = await apiClient.patch(`/admin/users/${targetUser._id}/role`, {
        role: nextRole,
      });
      showToast(res.data.message, "success");
      loadUsers();
    } catch (err) {
      showToast(extractErrorMessage(err, "Role update failed."), "danger");
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await apiClient.post("/admin/users", {
        ...form,
        role: "admin",
      });
      showToast(res.data.message || "Admin user created.", "success");
      setShowCreateModal(false);
      setForm({ fullName: "", email: "", phone: "", password: "" });
      loadUsers();
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to create admin user."), "danger");
    } finally {
      setCreating(false);
    }
  };

  return (
    <AdminLayout
      title="User & Role Management"
      subtitle="Control Admin, Doctor, and Patient accounts, roles, and portal access."
      actions={
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="btn-med-primary inline-flex items-center gap-1.5 text-xs"
        >
          <ShieldPlus className="h-4 w-4" />
          Add Admin User
        </button>
      }
    >
      {/* Role Overview Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="med-card p-4">
          <p className="text-xs font-medium text-slate-500">Total Users</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {(roleCounts.admin || 0) +
              (roleCounts.doctor || 0) +
              (roleCounts.patient || 0)}
          </p>
        </div>
        <div className="med-card p-4">
          <p className="text-xs font-medium text-slate-500">Admins</p>
          <p className="mt-1 text-2xl font-bold text-purple-600">
            {roleCounts.admin || 0}
          </p>
        </div>
        <div className="med-card p-4">
          <p className="text-xs font-medium text-slate-500">Doctors</p>
          <p className="mt-1 text-2xl font-bold text-blue-600">
            {roleCounts.doctor || 0}
          </p>
        </div>
        <div className="med-card p-4">
          <p className="text-xs font-medium text-slate-500">Patients</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {roleCounts.patient || 0}
          </p>
        </div>
      </div>

      {/* Filters */}
      <form
        onSubmit={handleFilter}
        className="med-card mb-6 grid gap-3 p-4 md:grid-cols-4"
      >
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, email, or phone..."
            className="input-med pl-9"
          />
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="input-med"
        >
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="doctor">Doctor</option>
          <option value="patient">Patient</option>
        </select>
        <div className="flex gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-med flex-1"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button type="submit" className="btn-med-primary px-4 text-xs">
            Filter
          </button>
        </div>
      </form>

      {/* Users Table */}
      {loading ? (
        <LoadingSpinner label="Loading user directory..." />
      ) : (
        <div className="med-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">User</th>
                  <th className="px-4 py-3 text-left">Phone</th>
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = String(u._id) === String(currentUser?.id || currentUser?._id);
                  return (
                    <tr key={u._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">
                          {u.fullName}{" "}
                          {isSelf && (
                            <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {u.phone || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${u.fullName}`}
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold capitalize disabled:cursor-not-allowed disabled:opacity-60 ${
                            ROLE_STYLES[u.role] || "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <option value="admin">Admin</option>
                          <option value="doctor">Doctor</option>
                          <option value="patient">Patient</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={u.isActive ? "Active" : "Inactive"} />
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateShort(u.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleToggleStatus(u)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            u.isActive
                              ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                              : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          }`}
                        >
                          {u.isActive ? "Deactivate" : "Activate"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {users.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-sm text-slate-500"
                    >
                      No users match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination
        page={pagination.page}
        pages={pagination.pages}
        onPageChange={(nextPage) =>
          setSearchParams({
            ...(q.trim() ? { q: q.trim() } : {}),
            ...(role ? { role } : {}),
            ...(status ? { status } : {}),
            page: String(nextPage),
          })
        }
      />

      {/* Create Admin Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Create Administrator Account
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAdmin} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="input-med"
                  placeholder="Dr. Sarah Connor"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-med"
                  placeholder="admin2@medicareplus.com"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Phone Number
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="input-med"
                  placeholder="+91 98765 43210"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-med"
                  placeholder="Strong password"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="btn-med-primary text-xs"
                >
                  {creating ? "Creating..." : "Create Admin"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
