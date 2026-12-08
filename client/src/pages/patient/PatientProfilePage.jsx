import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Save } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { todayIso } from "../../utils/formatters";
import LoadingSpinner from "../../components/LoadingSpinner";

const profileSchema = z
  .object({
    fullName: z.string().min(2, "Full name must be at least 2 characters."),
    phone: z.string().regex(/^[0-9+\-\s()]{7,20}$/, "Invalid phone number."),
    dateOfBirth: z
      .string()
      .min(1, "Date of birth is required.")
      .refine((v) => v < todayIso(), "Date of birth must be in the past."),
    gender: z.enum(["Male", "Female", "Other"]),
    address: z.string().min(5, "Please enter a valid residential address."),
    bloodGroup: z.string().optional(),
    emergencyContact: z
      .string()
      .optional()
      .refine(
        (v) => !v || /^[0-9+\-\s()]{7,20}$/.test(v),
        "Invalid emergency contact format."
      ),
    currentPassword: z.string().optional(),
    newPassword: z.string().optional(),
    confirmPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.newPassword || data.currentPassword) {
      if (!data.currentPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Current password is required to change password.",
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

export default function PatientProfilePage() {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    apiClient
      .get("/patient/profile")
      .then((res) => {
        const { user, patient } = res.data.data;
        setEmail(user.email);
        reset({
          fullName: user.fullName || "",
          phone: user.phone || "",
          dateOfBirth: patient.dateOfBirth || "",
          gender: patient.gender || "Male",
          address: patient.address || "",
          bloodGroup: patient.bloodGroup || "",
          emergencyContact: patient.emergencyContact || "",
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
      const res = await apiClient.put("/patient/profile", values);
      await refreshUser();
      showToast(res.data.message, "success");
      reset({
        ...values,
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to update profile."), "danger");
    }
  };

  if (loading) return <LoadingSpinner label="Loading profile..." />;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">My Profile</h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Keep your contact details and emergency information up to date.
          </p>
        </div>
        <Link
          to="/patient/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      <div className="med-card p-6 sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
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
                Email Address (Read-only)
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold mb-1">Date of Birth</label>
                <input
                  type="date"
                  max={todayIso()}
                  {...register("dateOfBirth")}
                  className="input-med"
                />
                {errors.dateOfBirth && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.dateOfBirth.message}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Gender</label>
                <select {...register("gender")} className="input-med">
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold mb-1">Address</label>
              <input type="text" {...register("address")} className="input-med" />
              {errors.address && (
                <p className="mt-1 text-xs text-rose-600">{errors.address.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">Blood Group</label>
              <select {...register("bloodGroup")} className="input-med">
                <option value="">Not specified</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-1">
                Emergency Contact
              </label>
              <input
                type="tel"
                {...register("emergencyContact")}
                className="input-med"
              />
              {errors.emergencyContact && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.emergencyContact.message}
                </p>
              )}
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
              {isSubmitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
