import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Save } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import DoctorAvatar from "../../components/DoctorAvatar";
import LoadingSpinner from "../../components/LoadingSpinner";

const doctorProfileSchema = z
  .object({
    fullName: z.string().min(2, "Full name must be at least 2 characters."),
    phone: z.string().regex(/^[0-9+\-\s()]{7,20}$/, "Invalid phone number."),
    qualification: z.string().min(2, "Qualification is required."),
    experienceYears: z.coerce.number().min(0, "Must be 0 or greater."),
    consultationFee: z.coerce.number().min(0, "Must be 0 or greater."),
    bio: z.string().optional(),
    isAvailable: z.boolean().optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword || data.currentPassword) {
      if (!data.currentPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Current password is required.",
          path: ["currentPassword"],
        });
      }
      if (
        !data.newPassword ||
        data.newPassword.length < 8 ||
        !/[A-Za-z]/.test(data.newPassword) ||
        !/\d/.test(data.newPassword)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "New password must be 8+ chars with letters and numbers.",
          path: ["newPassword"],
        });
      }
      if (data.newPassword !== data.confirmPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Passwords do not match.",
          path: ["confirmPassword"],
        });
      }
    }
  });

export default function DoctorProfilePage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [doctor, setDoctor] = useState(null);
  const [email, setEmail] = useState("");
  const [photoFile, setPhotoFile] = useState(null);
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(doctorProfileSchema),
  });

  useEffect(() => {
    apiClient
      .get("/doctor/profile")
      .then((res) => {
        const { user, doctor: doc } = res.data.data;
        setDoctor(doc);
        setEmail(user.email);
        reset({
          fullName: user.fullName || "",
          phone: user.phone || "",
          qualification: doc.qualification || "",
          experienceYears: doc.experienceYears ?? 0,
          consultationFee: Number(doc.consultationFee ?? 500).toFixed(2),
          bio: doc.bio || "",
          isAvailable: Boolean(doc.isAvailable),
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      })
      .catch((err) => {
        showToast(extractErrorMessage(err, "Unable to load profile."), "danger");
      })
      .finally(() => setLoading(false));
  }, [reset]);

  const onSubmit = async (values) => {
    try {
      const formData = new FormData();
      formData.append("fullName", values.fullName);
      formData.append("phone", values.phone);
      formData.append("qualification", values.qualification);
      formData.append("experienceYears", String(values.experienceYears));
      formData.append("consultationFee", String(values.consultationFee));
      formData.append("bio", values.bio || "");
      formData.append("isAvailable", String(Boolean(values.isAvailable)));
      if (values.currentPassword) {
        formData.append("currentPassword", values.currentPassword);
      }
      if (values.newPassword) {
        formData.append("newPassword", values.newPassword);
        formData.append("confirmPassword", values.confirmPassword || "");
      }
      if (photoFile) {
        formData.append("profilePhoto", photoFile);
      }

      const res = await apiClient.put("/doctor/profile", formData);
      setDoctor(res.data.data.doctor);
      setPhotoFile(null);
      await refreshUser();
      showToast(res.data.message, "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to update profile."), "danger");
    }
  };

  if (loading) return <LoadingSpinner label="Loading doctor profile..." />;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Doctor Profile
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Update your professional credentials, consultation fee, and profile photo.
          </p>
        </div>
        <Link
          to="/doctor/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      <div className="med-card p-6 sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <DoctorAvatar
              src={doctor?.profilePhoto}
              alt={doctor?.specialization?.name}
              size="md"
            />
            <div className="flex-1">
              <label className="block text-sm font-semibold mb-1">
                Update Profile Photo
              </label>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.svg"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-med-light file:px-3 file:py-2 file:text-xs file:font-semibold file:text-med-primary hover:file:bg-blue-100"
              />
              <p className="mt-1 text-[11px] text-med-muted">
                Max 2 MB (PNG, JPG, WEBP, SVG). Stored in Cloudinary when configured.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-1">Full Name</label>
              <input type="text" {...register("fullName")} className="input-med" />
              {errors.fullName && (
                <p className="mt-1 text-xs text-rose-600">{errors.fullName.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">
                Email (Read-only)
              </label>
              <input
                type="email"
                value={email}
                disabled
                className="input-med bg-slate-100 text-slate-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Phone Number</label>
              <input type="tel" {...register("phone")} className="input-med" />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">
                Specialization
              </label>
              <input
                type="text"
                value={doctor?.specialization?.name || ""}
                disabled
                className="input-med bg-slate-100 text-slate-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Qualification</label>
              <input type="text" {...register("qualification")} className="input-med" />
              {errors.qualification && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.qualification.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Experience (Yrs)
                </label>
                <input
                  type="number"
                  min={0}
                  {...register("experienceYears")}
                  className="input-med"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Fee (&#8377;)</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  {...register("consultationFee")}
                  className="input-med"
                />
              </div>
            </div>

            <div className="md:col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                id="doc_is_available"
                {...register("isAvailable")}
                className="h-4 w-4 rounded border-slate-300 text-med-primary"
              />
              <label htmlFor="doc_is_available" className="text-sm font-semibold">
                Available for Bookings
              </label>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold mb-1">
                Professional Bio
              </label>
              <textarea rows={3} {...register("bio")} className="input-med" />
            </div>
          </div>

          <hr className="border-med-border" />
          <h2 className="text-base font-bold text-med-navy">
            Change Password (Optional)
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-1">
                Current Password
              </label>
              <input
                type="password"
                {...register("currentPassword")}
                className="input-med"
              />
              {errors.currentPassword && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.currentPassword.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">New Password</label>
              <input
                type="password"
                {...register("newPassword")}
                className="input-med"
              />
              {errors.newPassword && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.newPassword.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                {...register("confirmPassword")}
                className="input-med"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={isSubmitting} className="btn-med-primary px-6">
              <Save className="h-4 w-4" />
              {isSubmitting ? "Updating..." : "Update Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
