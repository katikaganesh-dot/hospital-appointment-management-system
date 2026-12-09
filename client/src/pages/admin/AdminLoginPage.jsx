import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck, Lock, AlertTriangle, ArrowLeft } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { extractErrorMessage } from "../../api/client";

const adminLoginSchema = z.object({
  email: z.string().email("Please enter a valid admin email address."),
  password: z.string().min(1, "Please enter your password."),
});

export default function AdminLoginPage() {
  const { login, logout, isAuthenticated, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextUrl = searchParams.get("next");
  const [roleError, setRoleError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(adminLoginSchema),
  });

  useEffect(() => {
    if (isAuthenticated && user?.role === "admin") {
      navigate("/admin/dashboard", { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const onSubmit = async (values) => {
    setRoleError("");
    try {
      const loggedUser = await login(values.email, values.password, "admin");
      if (loggedUser?.role !== "admin") {
        logout();
        const msg =
          "Access denied. Only authorized Admin accounts can access the Admin Dashboard.";
        setRoleError(msg);
        showToast(msg, "danger");
        return;
      }

      showToast(`Welcome back, ${loggedUser.fullName}!`, "success");
      if (nextUrl && nextUrl.startsWith("/admin") && !nextUrl.startsWith("//")) {
        navigate(nextUrl, { replace: true });
      } else {
        navigate("/admin/dashboard", { replace: true });
      }
    } catch (err) {
      const msg = extractErrorMessage(err, "Invalid email or password.");
      setRoleError(msg);
      showToast(msg, "danger");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="med-card border border-slate-200 p-6 sm:p-8">
        <div className="mb-6 text-center">
          <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-md">
            <ShieldCheck className="h-6 w-6 text-blue-400" />
          </span>
          <h1 className="text-2xl font-bold text-slate-900">Admin Console Login</h1>
          <p className="mt-1 text-xs text-slate-500">
            Authorized Hospital Administrators only
          </p>
        </div>

        {isAuthenticated && user && user.role !== "admin" && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">
                  Signed in as {user.fullName} ({user.role})
                </p>
                <p className="mt-0.5">
                  Non-admin accounts cannot enter the Admin Dashboard. Sign in with an
                  Administrator account below or return to the portal.
                </p>
                <button
                  type="button"
                  onClick={logout}
                  className="mt-2 font-semibold text-amber-900 underline"
                >
                  Sign out current account
                </button>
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
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              Administrator Email
            </label>
            <input
              type="email"
              {...register("email")}
              className="input-med"
              placeholder="admin@medicareplus.com"
            />
            {errors.email && (
              <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-slate-800">
              Password
            </label>
            <input
              type="password"
              {...register("password")}
              className="input-med"
              placeholder="Enter administrator password"
            />
            {errors.password && (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {isSubmitting ? "Verifying credentials..." : "Sign In to Admin Console"}
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <Link to="/patient/login" className="inline-flex items-center gap-1 hover:text-blue-600">
            <ArrowLeft className="h-3.5 w-3.5" />
            Patient Login
          </Link>
          <Link to="/login" className="hover:text-blue-600">
            Doctor / Staff Login
          </Link>
          <Link to="/" className="hover:text-blue-600">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
