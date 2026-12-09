import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <div className="med-card p-10">
        <ShieldAlert className="h-14 w-14 text-rose-500 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-med-navy mb-2">403 — Access Denied</h1>
        <p className="text-sm text-med-muted mb-6">
          You do not have permission to view this page or perform this action.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link to="/" className="btn-med-primary">
            Return to Homepage
          </Link>
          <Link to="/patient/login" className="btn-med-outline">
            Patient Login
          </Link>
          <Link to="/admin/login" className="btn-med-outline">
            Admin Login
          </Link>
        </div>
      </div>
    </div>
  );
}
