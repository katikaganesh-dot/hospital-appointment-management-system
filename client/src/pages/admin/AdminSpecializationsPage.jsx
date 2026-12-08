import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, Pencil, X } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import AdminLayout from "../../components/AdminLayout";
import SpecializationIcon from "../../components/SpecializationIcon";
import LoadingSpinner from "../../components/LoadingSpinner";

const deptSchema = z.object({
  name: z.string().min(2, "Department name must be at least 2 characters."),
  code: z.string().max(20).optional(),
  iconClass: z.string().min(1),
  description: z.string().optional(),
});

export default function AdminSpecializationsPage() {
  const { showToast } = useToast();
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editingDept, setEditingDept] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    code: "",
    iconClass: "bi-heart-pulse",
    description: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [detailData, setDetailData] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(deptSchema),
    defaultValues: {
      iconClass: "bi-heart-pulse",
    },
  });

  const loadDepartments = async () => {
    try {
      const res = await apiClient.get("/admin/departments");
      setDepartments(res.data.data.departments || []);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load departments."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const onCreate = async (values) => {
    try {
      const res = await apiClient.post("/admin/departments", values);
      showToast(res.data.message, "success");
      reset({ name: "", code: "", iconClass: "bi-heart-pulse", description: "" });
      loadDepartments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Create failed."), "danger");
    }
  };

  const openEditModal = (dept) => {
    setEditingDept(dept);
    setEditForm({
      name: dept.name || "",
      code: dept.code || "",
      iconClass: dept.iconClass || "bi-heart-pulse",
      description: dept.description || "",
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingDept) return;
    setSavingEdit(true);
    try {
      const res = await apiClient.put(`/admin/departments/${editingDept._id}`, editForm);
      showToast(res.data.message || "Department updated.", "success");
      setEditingDept(null);
      loadDepartments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Update failed."), "danger");
    } finally {
      setSavingEdit(false);
    }
  };

  const openDetailModal = async (deptId) => {
    setDetailLoading(true);
    setDetailData({ loading: true });
    try {
      const res = await apiClient.get(`/admin/departments/${deptId}`);
      setDetailData(res.data.data);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load department details."), "danger");
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggle = async (deptId) => {
    try {
      const res = await apiClient.patch(`/admin/departments/${deptId}/toggle`);
      showToast(res.data.message, "success");
      loadDepartments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Toggle failed."), "danger");
    }
  };

  const handleDelete = async (dept) => {
    if (!window.confirm(`Delete department '${dept.name}'?`)) return;
    try {
      const res = await apiClient.delete(`/admin/departments/${dept._id}`);
      showToast(res.data.message, "success");
      loadDepartments();
    } catch (err) {
      showToast(extractErrorMessage(err, "Delete failed."), "danger");
    }
  };

  return (
    <AdminLayout
      title="Hospital Departments"
      subtitle="Add, edit, inspect assigned doctors, or safely remove clinical departments."
    >
      {loading ? (
        <LoadingSpinner label="Loading departments..." />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <div className="med-card p-6">
              <h2 className="mb-4 text-lg font-bold text-slate-900">
                Add Department
              </h2>
              <form onSubmit={handleSubmit(onCreate)} className="space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-semibold">
                    Department Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    {...register("name")}
                    className="input-med"
                    placeholder="e.g., Ophthalmology"
                  />
                  {errors.name && (
                    <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-sm font-semibold">
                    Department Code
                  </label>
                  <input
                    type="text"
                    {...register("code")}
                    className="input-med"
                    placeholder="e.g., OPHT"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-semibold">Icon</label>
                  <select {...register("iconClass")} className="input-med">
                    <option value="bi-heart-pulse">Cardiology (Heart)</option>
                    <option value="bi-activity">Neurology (Activity)</option>
                    <option value="bi-bandaid">Orthopedics (Bone)</option>
                    <option value="bi-emoji-smile">Pediatrics (Smile)</option>
                    <option value="bi-sun">Dermatology (Sun)</option>
                    <option value="bi-eye">Ophthalmology (Eye)</option>
                    <option value="bi-lungs">Pulmonology (Wind)</option>
                    <option value="bi-clipboard2-pulse">General Medicine</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-semibold">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    {...register("description")}
                    className="input-med"
                    placeholder="Brief summary of services offered..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-med-primary w-full"
                >
                  {isSubmitting ? "Adding..." : "Add Department"}
                </button>
              </form>
            </div>
          </div>

          <div className="med-card p-6 lg:col-span-8">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Existing Departments ({departments.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Department</th>
                    <th className="px-3 py-2.5 text-left">Doctors</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.map((dept) => (
                    <tr key={dept._id} className="hover:bg-slate-50">
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                            <SpecializationIcon
                              iconClass={dept.iconClass}
                              className="h-4 w-4"
                            />
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {dept.name}{" "}
                              {dept.code && (
                                <span className="text-[11px] font-bold text-slate-500">
                                  ({dept.code})
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500">
                              {dept.description || "—"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                          {dept.doctorCount || 0}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        {dept.isActive ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            Active
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right space-x-1">
                        <button
                          type="button"
                          onClick={() => openDetailModal(dept._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(dept)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggle(dept._id)}
                          className="rounded-lg border border-amber-200 px-2 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                        >
                          {dept.isActive ? "Disable" : "Enable"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(dept)}
                          className="rounded-lg border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Edit Department Modal */}
      {editingDept && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Edit Department</h3>
              <button
                type="button"
                onClick={() => setEditingDept(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold">Department Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="input-med"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Code</label>
                <input
                  type="text"
                  value={editForm.code}
                  onChange={(e) => setEditForm({ ...editForm, code: e.target.value })}
                  className="input-med"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Icon</label>
                <select
                  value={editForm.iconClass}
                  onChange={(e) =>
                    setEditForm({ ...editForm, iconClass: e.target.value })
                  }
                  className="input-med"
                >
                  <option value="bi-heart-pulse">Cardiology (Heart)</option>
                  <option value="bi-activity">Neurology (Activity)</option>
                  <option value="bi-bandaid">Orthopedics (Bone)</option>
                  <option value="bi-emoji-smile">Pediatrics (Smile)</option>
                  <option value="bi-sun">Dermatology (Sun)</option>
                  <option value="bi-eye">Ophthalmology (Eye)</option>
                  <option value="bi-lungs">Pulmonology (Wind)</option>
                  <option value="bi-clipboard2-pulse">General Medicine</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Description</label>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) =>
                    setEditForm({ ...editForm, description: e.target.value })
                  }
                  className="input-med"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDept(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="btn-med-primary text-xs"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Department Details Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {detailData.department?.name || "Department Details"}
              </h3>
              <button
                type="button"
                onClick={() => setDetailData(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {detailLoading || detailData.loading ? (
              <LoadingSpinner label="Loading department overview..." />
            ) : (
              <div className="space-y-4 text-sm">
                <p className="text-xs text-slate-600">
                  {detailData.department?.description || "No description provided."}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Assigned Doctors</p>
                    <p className="text-xl font-bold text-slate-900">
                      {detailData.doctors?.length || 0}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">Total Appointments</p>
                    <p className="text-xl font-bold text-blue-700">
                      {detailData.appointmentCount || 0}
                    </p>
                  </div>
                </div>
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Department Doctors
                  </h4>
                  {detailData.doctors?.length > 0 ? (
                    <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                      {detailData.doctors.map((doc) => (
                        <li
                          key={doc._id}
                          className="flex items-center justify-between px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              Dr. {doc.user?.fullName}
                            </p>
                            <p className="text-slate-500">{doc.qualification}</p>
                          </div>
                          <span className="font-semibold text-slate-700">
                            &#8377;{Number(doc.consultationFee || 0).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No doctors assigned to this department yet.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
