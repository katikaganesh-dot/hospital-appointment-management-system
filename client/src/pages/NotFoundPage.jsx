import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <div className="med-card p-10">
        <Compass className="h-14 w-14 text-med-primary mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-med-navy mb-2">404 — Page Not Found</h1>
        <p className="text-sm text-med-muted mb-6">
          The requested page could not be found or has been moved.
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
