import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck, LogIn } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { extractErrorMessage } from "../api/client";

const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

function roleHome(role) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "doctor") return "/doctor/dashboard";
  return "/patient/dashboard";
}

export default function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextUrl = searchParams.get("next");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(roleHome(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const onSubmit = async (values) => {
    try {
      const loggedUser = await login(values.email, values.password);
      showToast(`Welcome back, ${loggedUser.fullName}!`, "success");
      if (nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//")) {
        navigate(nextUrl, { replace: true });
      } else {
        navigate(roleHome(loggedUser.role), { replace: true });
      }
    } catch (err) {
      showToast(extractErrorMessage(err, "Invalid email or password."), "danger");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="med-card p-6 sm:p-8">
        <div className="text-center mb-6">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-med-primary to-sky-400 text-white shadow-md shadow-blue-500/25 mb-3">
            <ShieldCheck className="h-6 w-6" />
          </span>
          <h1 className="text-2xl font-bold text-med-navy">Portal Login</h1>
          <p className="text-xs text-med-muted mt-1">
            Sign in to your Patient, Doctor, or Admin account
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-med-navy mb-1">
              Email Address
            </label>
            <input
              type="email"
              {...register("email")}
              className="input-med"
              placeholder="you@example.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-med-navy mb-1">
              Password
            </label>
            <input
              type="password"
              {...register("password")}
              className="input-med"
              placeholder="Enter your password"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-med-primary w-full py-2.5"
          >
            <LogIn className="h-4 w-4" />
            {isSubmitting ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <hr className="my-6 border-med-border" />
        <p className="text-center text-xs text-med-muted">
          New patient?{" "}
          <Link to="/register" className="font-semibold text-med-primary hover:underline">
            Create a Patient Account
          </Link>
        </p>
        <p className="mt-2 text-center text-xs text-med-muted">
          Hospital Administrator?{" "}
          <Link to="/admin/login" className="font-semibold text-slate-700 hover:text-med-primary hover:underline">
            Admin Console Login
          </Link>
        </p>
      </div>
    </div>
  );
}
