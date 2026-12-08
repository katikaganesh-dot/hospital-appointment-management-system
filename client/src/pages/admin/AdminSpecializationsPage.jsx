import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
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

  if (loading) return <LoadingSpinner label="Loading departments..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Hospital Departments
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Add new clinical departments, manage codes, or toggle visibility.
          </p>
        </div>
        <Link
          to="/admin/dashboard"
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          Dashboard
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4">
          <div className="med-card p-6">
            <h2 className="text-lg font-bold text-med-navy mb-4">
              Add Department
            </h2>
            <form onSubmit={handleSubmit(onCreate)} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-1">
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
                <label className="block text-sm font-semibold mb-1">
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
                <label className="block text-sm font-semibold mb-1">Icon</label>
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
                <label className="block text-sm font-semibold mb-1">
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

        <div className="lg:col-span-8 med-card p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Existing Departments ({departments.length})
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                <tr>
                  <th className="px-3 py-2.5 text-left">Department</th>
                  <th className="px-3 py-2.5 text-left">Doctors</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-med-border">
                {departments.map((dept) => (
                  <tr key={dept._id}>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <span className="h-9 w-9 rounded-xl bg-med-light text-med-primary flex items-center justify-center shrink-0">
                          <SpecializationIcon iconClass={dept.iconClass} className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="font-semibold">
                            {dept.name}{" "}
                            {dept.code && (
                              <span className="text-[11px] font-bold text-med-muted">
                                ({dept.code})
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-med-muted">
                            {dept.description || "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-med-primary">
                        {dept.doctorCount || 0}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {dept.isActive ? (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Active
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggle(dept._id)}
                        className="rounded-lg border border-med-primary px-2.5 py-1 text-xs font-semibold text-med-primary hover:bg-med-light"
                      >
                        {dept.isActive ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(dept)}
                        className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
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
    </div>
  );
}
