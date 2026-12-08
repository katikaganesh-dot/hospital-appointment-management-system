import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Save } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import LoadingSpinner from "../../components/LoadingSpinner";

function createSchema(isEdit) {
  return z
    .object({
      fullName: z.string().min(2, "Doctor full name is required."),
      email: z.string().email("Valid email address is required."),
      phone: z.string().regex(/^[0-9+\-\s()]{7,20}$/, "Valid phone number is required."),
      specializationId: z.string().min(1, "Please select a specialization."),
      qualification: z.string().min(2, "Qualification is required."),
      experienceYears: z.coerce.number().min(0, "Must be 0 or greater."),
      consultationFee: z.coerce.number().min(0, "Must be 0 or greater."),
      password: z.string().optional(),
      isAvailable: z.boolean().optional(),
      isActive: z.boolean().optional(),
      bio: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      const pw = data.password || "";
      if (!isEdit && !pw) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Initial password is required.",
          path: ["password"],
        });
        return;
      }
      if (
        pw &&
        (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Password must be 8+ chars with letters and numbers.",
          path: ["password"],
        });
      }
    });
}

export default function AdminDoctorFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [specializations, setSpecializations] = useState([]);
  const [doctorName, setDoctorName] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createSchema(isEdit)),
    defaultValues: {
      experienceYears: 1,
      consultationFee: "500.00",
      isAvailable: true,
      isActive: true,
    },
  });

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        if (isEdit) {
          const res = await apiClient.get(`/admin/doctors/${id}`);
          if (!active) return;
          const { doctor, specializations: specs } = res.data.data;
          setSpecializations(specs || []);
          setDoctorName(doctor.user?.fullName || "");
          reset({
            fullName: doctor.user?.fullName || "",
            email: doctor.user?.email || "",
            phone: doctor.user?.phone || "",
            specializationId: doctor.specialization?._id || "",
            qualification: doctor.qualification || "",
            experienceYears: doctor.experienceYears ?? 0,
            consultationFee: Number(doctor.consultationFee ?? 500).toFixed(2),
            isAvailable: Boolean(doctor.isAvailable),
            isActive: Boolean(doctor.user?.isActive),
            bio: doctor.bio || "",
            password: "",
          });
        } else {
          const res = await apiClient.get("/admin/specializations");
          if (!active) return;
          setSpecializations(
            (res.data.data.specializations || []).filter((s) => s.isActive)
          );
        }
      } catch (err) {
        showToast(extractErrorMessage(err, "Unable to load form data."), "danger");
        navigate("/admin/doctors");
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [id, isEdit, navigate, reset]);

  const onSubmit = async (values) => {
    try {
      const formData = new FormData();
      formData.append("fullName", values.fullName);
      formData.append("email", values.email);
      formData.append("phone", values.phone);
      formData.append("specializationId", values.specializationId);
      formData.append("qualification", values.qualification);
      formData.append("experienceYears", String(values.experienceYears));
      formData.append("consultationFee", String(values.consultationFee));
      formData.append("bio", values.bio || "");
      formData.append("isAvailable", String(Boolean(values.isAvailable)));
      if (isEdit) {
        formData.append("isActive", String(Boolean(values.isActive)));
      }
      if (values.password) {
        formData.append("password", values.password);
      }
      if (photoFile) {
        formData.append("profilePhoto", photoFile);
      }

      const res = isEdit
        ? await apiClient.put(`/admin/doctors/${id}`, formData)
        : await apiClient.post("/admin/doctors", formData);

      showToast(res.data.message, "success");
      navigate("/admin/doctors");
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to save doctor."), "danger");
    }
  };

  if (loading) return <LoadingSpinner label="Loading doctor form..." />;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            {isEdit ? `Edit Doctor: Dr. ${doctorName}` : "Add New Doctor"}
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Configure doctor credentials, specialization, fee, and availability.
          </p>
        </div>
        <Link
          to="/admin/doctors"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Doctors
        </Link>
      </div>

      <div className="med-card p-6 sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input type="text" {...register("fullName")} className="input-med" />
              {errors.fullName && (
                <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <input type="email" {...register("email")} className="input-med" />
              {errors.email && (
                <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-1">
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <input type="tel" {...register("phone")} className="input-med" />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Specialization <span className="text-rose-500">*</span>
              </label>
              <select {...register("specializationId")} className="input-med">
                <option value="">Select Specialization</option>
                {specializations.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {errors.specializationId && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.specializationId.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Qualification <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                {...register("qualification")}
                className="input-med"
                placeholder="e.g., MBBS, MD"
              />
              {errors.qualification && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.qualification.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-1">
                Experience (Years) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                {...register("experienceYears")}
                className="input-med"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Consultation Fee (&#8377;) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                {...register("consultationFee")}
                className="input-med"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Profile Photo
              </label>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.svg"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-med-light file:px-3 file:py-2 file:text-xs file:font-semibold file:text-med-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-sm font-semibold mb-1">
                {isEdit ? "Reset Password (Optional)" : "Initial Password"}{" "}
                {!isEdit && <span className="text-rose-500">*</span>}
              </label>
              <input type="password" {...register("password")} className="input-med" />
              <p className="mt-1 text-[11px] text-med-muted">
                Min 8 characters with letters and numbers.
              </p>
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="inline-flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  {...register("isAvailable")}
                  className="h-4 w-4 rounded border-slate-300 text-med-primary"
                />
                Available for Booking
              </label>
              {isEdit && (
                <label className="inline-flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    {...register("isActive")}
                    className="h-4 w-4 rounded border-slate-300 text-med-primary"
                  />
                  Account Active
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold mb-1">
              Bio / Clinical Summary
            </label>
            <textarea rows={3} {...register("bio")} className="input-med" />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Link
              to="/admin/doctors"
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button type="submit" disabled={isSubmitting} className="btn-med-primary px-6">
              <Save className="h-4 w-4" />
              {isSubmitting
                ? "Saving..."
                : isEdit
                ? "Save Doctor Changes"
                : "Create Doctor Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
