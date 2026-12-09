import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage } from "../api/client";
import { todayIso } from "../utils/formatters";

const registerSchema = z
  .object({
    fullName: z.string().min(2, "Full name must be at least 2 characters."),
    email: z.string().email("Please enter a valid email address."),
    phone: z
      .string()
      .regex(/^[0-9+\-\s()]{7,20}$/, "Enter a valid phone number (7-20 chars)."),
    dateOfBirth: z
      .string()
      .min(1, "Date of birth is required.")
      .refine((v) => v < todayIso(), "Date of birth must be in the past."),
    gender: z.enum(["Male", "Female", "Other"], {
      errorMap: () => ({ message: "Please select a valid gender." }),
    }),
    address: z.string().min(5, "Please provide your residential address."),
    bloodGroup: z.string().optional(),
    emergencyContact: z
      .string()
      .optional()
      .refine(
        (v) => !v || /^[0-9+\-\s()]{7,20}$/.test(v),
        "Invalid emergency contact phone format."
      ),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .refine(
        (v) => /[A-Za-z]/.test(v) && /\d/.test(v),
        "Password must include at least one letter and one number."
      ),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export default function RegisterPage() {
  const { registerPatient, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      gender: "",
      bloodGroup: "",
    },
  });

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const onSubmit = async (values) => {
    try {
      await registerPatient(values);
      showToast(
        "Registration successful! Please sign in with your credentials.",
        "success"
      );
      navigate("/patient/login");
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to complete registration."), "danger");
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="med-card p-6 sm:p-10">
        <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-med-primary mb-2">
          Patient Portal
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-med-navy mb-1">
          Create Patient Account
        </h1>
        <p className="text-xs text-med-muted mb-6">
          Register once to search specialists, book appointments, and manage your medical visits.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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

            <div>
              <label className="block text-sm font-semibold mb-1">
                Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                type="tel"
                {...register("phone")}
                className="input-med"
                placeholder="+91 98765 43210"
              />
              {errors.phone && (
                <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Date of Birth <span className="text-rose-500">*</span>
                </label>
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
                <label className="block text-sm font-semibold mb-1">
                  Gender <span className="text-rose-500">*</span>
                </label>
                <select {...register("gender")} className="input-med">
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {errors.gender && (
                  <p className="mt-1 text-xs text-rose-600">{errors.gender.message}</p>
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-semibold mb-1">
                Residential Address <span className="text-rose-500">*</span>
              </label>
              <input type="text" {...register("address")} className="input-med" />
              {errors.address && (
                <p className="mt-1 text-xs text-rose-600">{errors.address.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Blood Group (Optional)
              </label>
              <select {...register("bloodGroup")} className="input-med">
                <option value="">Select Blood Group</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Emergency Contact (Optional)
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

            <div>
              <label className="block text-sm font-semibold mb-1">
                Password <span className="text-rose-500">*</span>
              </label>
              <input type="password" {...register("password")} className="input-med" />
              <p className="mt-1 text-[11px] text-med-muted">
                Min 8 characters with at least one letter and one number.
              </p>
              {errors.password && (
                <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Confirm Password <span className="text-rose-500">*</span>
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

          <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs text-med-muted">
              Already registered?{" "}
              <Link to="/patient/login" className="font-semibold text-med-primary hover:underline">
                Sign In
              </Link>
            </span>
            <button type="submit" disabled={isSubmitting} className="btn-med-primary px-6 py-2.5">
              <CheckCircle2 className="h-4 w-4" />
              {isSubmitting ? "Creating Account..." : "Complete Registration"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
