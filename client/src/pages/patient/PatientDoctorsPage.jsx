import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Search, GraduationCap, Briefcase } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import DoctorAvatar from "../../components/DoctorAvatar";
import Pagination from "../../components/Pagination";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function PatientDoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [specId, setSpecId] = useState(searchParams.get("specializationId") || "");
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const [doctors, setDoctors] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const queryQ = searchParams.get("q") || "";
    const querySpec = searchParams.get("specializationId") || "";
    setQ(queryQ);
    setSpecId(querySpec);

    let active = true;
    setLoading(true);
    apiClient
      .get("/doctors", {
        params: {
          q: queryQ || undefined,
          specializationId: querySpec || undefined,
          page,
        },
      })
      .then((res) => {
        if (!active) return;
        setDoctors(res.data.data.doctors || []);
        setSpecializations(res.data.data.specializations || []);
        setPagination(res.data.data.pagination || { page: 1, pages: 1 });
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Unable to load doctors."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams, page]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const next = {};
    if (q.trim()) next.q = q.trim();
    if (specId) next.specializationId = specId;
    next.page = "1";
    setSearchParams(next);
  };

  const handleReset = () => {
    setQ("");
    setSpecId("");
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Find Doctors &amp; Book Appointment
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Search by specialist name or filter by medical department.
          </p>
        </div>
        <Link
          to="/patient/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-med-navy hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="med-card p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="input-med pl-10"
              placeholder="Search doctor name or qualification..."
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={specId}
              onChange={(e) => setSpecId(e.target.value)}
              className="input-med"
            >
              <option value="">All Specializations</option>
              {specializations.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3 flex gap-2">
            <button type="submit" className="btn-med-primary flex-1">
              Filter
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
            >
              Reset
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading doctors..." />
      ) : doctors.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctors.map((doc) => (
              <div key={doc._id} className="med-card-hover p-6 flex flex-col">
                <div className="flex items-center gap-3.5 mb-3">
                  <DoctorAvatar src={doc.profilePhoto} alt={`Dr. ${doc.user?.fullName}`} />
                  <div>
                    <h3 className="text-lg font-bold text-med-navy">
                      Dr. {doc.user?.fullName}
                    </h3>
                    <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-med-primary">
                      {doc.specialization?.name}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-med-muted mb-2">
                  <GraduationCap className="h-4 w-4 text-med-primary shrink-0" />
                  <span>{doc.qualification}</span>
                </div>
                <p className="text-xs text-slate-600 flex-1 mb-4">
                  {doc.bio || "Dedicated outpatient medical specialist."}
                </p>
                <div className="flex items-center justify-between text-xs border-t border-slate-100 pt-3 mb-4">
                  <span className="inline-flex items-center gap-1 text-med-muted">
                    <Briefcase className="h-3.5 w-3.5 text-med-primary" />
                    {doc.experienceYears} yrs exp.
                  </span>
                  <span className="font-bold text-sm">
                    &#8377;{Number(doc.consultationFee).toFixed(0)}
                  </span>
                  {doc.isAvailable ? (
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-semibold text-emerald-700">
                      Available
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-600">
                      Unavailable
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to={`/doctors/${doc._id}`}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    Profile
                  </Link>
                  {doc.isAvailable ? (
                    <Link
                      to={`/patient/book/${doc._id}`}
                      className="btn-med-primary py-2 text-xs"
                    >
                      Book Slot
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="rounded-xl bg-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 cursor-not-allowed"
                    >
                      Unavailable
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination
            page={pagination.page}
            pages={pagination.pages}
            onPageChange={(newPage) => {
              const next = Object.fromEntries(searchParams.entries());
              next.page = String(newPage);
              setSearchParams(next);
            }}
          />
        </>
      ) : (
        <div className="med-card p-10 text-center text-sm text-med-muted">
          No doctors found matching your criteria.
        </div>
      )}
    </div>
  );
}
