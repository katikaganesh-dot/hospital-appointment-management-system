import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck, LogIn, User, AlertTriangle } from "lucide-react";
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
  const { login, logout, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const nextUrl = searchParams.get("next");
  const [roleError, setRoleError] = useState("");

  const isPatientPortal = location.pathname === "/patient/login";

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
  });

  useEffect(() => {
    setRoleError("");
  }, [location.pathname]);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (isPatientPortal) {
      if (user.role === "patient") {
        navigate("/patient/dashboard", { replace: true });
      }
      return;
    }
    navigate(roleHome(user.role), { replace: true });
  }, [isAuthenticated, user, isPatientPortal, navigate]);

  const onSubmit = async (values) => {
    setRoleError("");
    try {
      const loggedUser = await login(
        values.email,
        values.password,
        isPatientPortal ? "patient" : null
      );

      if (isPatientPortal && loggedUser?.role !== "patient") {
        logout();
        const msg =
          "Access denied. This login page is restricted to Patient accounts. Please use Admin Login or General Portal Login.";
        setRoleError(msg);
        showToast(msg, "danger");
        return;
      }

      showToast(`Welcome back, ${loggedUser.fullName}!`, "success");
      if (
        nextUrl &&
        nextUrl.startsWith("/") &&
        !nextUrl.startsWith("//") &&
        (!isPatientPortal || nextUrl.startsWith("/patient"))
      ) {
        navigate(nextUrl, { replace: true });
      } else {
        navigate(
          isPatientPortal ? "/patient/dashboard" : roleHome(loggedUser.role),
          { replace: true }
        );
      }
    } catch (err) {
      const msg = extractErrorMessage(err, "Invalid email or password.");
      setRoleError(msg);
      showToast(msg, "danger");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:py-14">
      <div className="med-card p-6 sm:p-8">
        <div className="mb-6 text-center">
          <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-med-primary to-sky-400 text-white shadow-md shadow-blue-500/25">
            {isPatientPortal ? (
              <User className="h-6 w-6" />
            ) : (
              <ShieldCheck className="h-6 w-6" />
            )}
          </span>
          <h1 className="text-2xl font-bold text-med-navy">
            {isPatientPortal ? "Patient Portal Login" : "Portal Login"}
          </h1>
          <p className="mt-1 text-xs text-med-muted">
            {isPatientPortal
              ? "Sign in to manage appointments, prescriptions, and medical records"
              : "Sign in to your Patient, Doctor, or Admin account"}
          </p>
        </div>

        {isPatientPortal && isAuthenticated && user && user.role !== "patient" && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">
                  Signed in as {user.fullName} ({user.role})
                </p>
                <p className="mt-0.5">
                  This login portal is for Patient accounts.
                </p>
                <div className="mt-2 flex flex-wrap gap-3 font-semibold">
                  <Link
                    to={roleHome(user.role)}
                    className="text-amber-900 underline"
                  >
                    Go to my dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    className="text-rose-700 underline"
                  >
                    Sign out
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {roleError && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{roleError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-semibold text-med-navy">
              Email Address
            </label>
            <input
              type="email"
              {...register("email")}
              className="input-med"
              placeholder={
                isPatientPortal ? "patient@example.com" : "you@example.com"
              }
              autoComplete="email"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-med-navy">
              Password
            </label>
            <input
              type="password"
              {...register("password")}
              className="input-med"
              placeholder="Enter your password"
              autoComplete="current-password"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-med-primary w-full py-2.5"
          >
            <LogIn className="h-4 w-4" />
            {isSubmitting
              ? "Signing In..."
              : isPatientPortal
              ? "Sign In as Patient"
              : "Sign In"}
          </button>
        </form>

        <hr className="my-6 border-med-border" />
        <p className="text-center text-xs text-med-muted">
          New patient?{" "}
          <Link
            to="/register"
            className="font-semibold text-med-primary hover:underline"
          >
            Create a Patient Account
          </Link>
        </p>
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-3 text-xs text-med-muted">
          <Link
            to="/admin/login"
            className="font-semibold text-slate-700 hover:text-med-primary hover:underline"
          >
            Admin Login
          </Link>
          {isPatientPortal ? (
            <Link
              to="/login"
              className="font-semibold text-slate-700 hover:text-med-primary hover:underline"
            >
              Doctor / Staff Login
            </Link>
          ) : (
            <Link
              to="/patient/login"
              className="font-semibold text-slate-700 hover:text-med-primary hover:underline"
            >
              Patient Login
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
