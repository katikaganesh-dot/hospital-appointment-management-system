import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { formatDateShort, formatTime12h } from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import LoadingSpinner from "../../components/LoadingSpinner";
import AdminLayout from "../../components/AdminLayout";

export default function AdminPatientDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiClient
      .get(`/admin/patients/${id}`)
      .then((res) => setData(res.data.data))
      .catch((err) => setError(extractErrorMessage(err, "Patient not found.")))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingSpinner label="Loading patient details..." />;
  if (error || !data?.patient) {
    return (
      <AdminLayout title="Patient Profile">
        <div className="mx-auto max-w-xl py-10 text-center">
          <div className="med-card p-8">
            <p className="mb-4 text-sm text-rose-600">{error || "Patient not found."}</p>
            <Link to="/admin/patients" className="btn-med-primary">
              Back to Patients
            </Link>
          </div>
        </div>
      </AdminLayout>
    );
  }

  const { patient, appointments } = data;

  return (
    <AdminLayout
      title={patient.user?.fullName || "Patient Profile"}
      subtitle="Patient demographics, contact records, and consultation history."
      actions={
        <Link
          to="/admin/patients"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Patients
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 med-card p-6">
          <h1 className="text-xl font-bold text-med-navy">
            {patient.user?.fullName}
          </h1>
          <p className="text-xs text-med-muted mb-4">{patient.user?.email}</p>
          <div className="space-y-2 text-xs">
            <div>
              <strong>Phone:</strong> {patient.user?.phone}
            </div>
            <div>
              <strong>Gender:</strong> {patient.gender}
            </div>
            <div>
              <strong>DOB:</strong> {formatDateShort(patient.dateOfBirth)} (
              {patient.age} yrs)
            </div>
            <div>
              <strong>Blood Group:</strong> {patient.bloodGroup || "Not set"}
            </div>
            <div>
              <strong>Emergency Contact:</strong>{" "}
              {patient.emergencyContact || "Not set"}
            </div>
            <div>
              <strong>Address:</strong> {patient.address}
            </div>
            <div>
              <strong>Registered:</strong>{" "}
              {formatDateShort(patient.createdAt)}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 med-card p-6">
          <h2 className="text-lg font-bold text-med-navy mb-4">
            Appointment History ({appointments.length})
          </h2>
          {appointments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Code</th>
                    <th className="px-3 py-2.5 text-left">Doctor</th>
                    <th className="px-3 py-2.5 text-left">Date &amp; Time</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {appointments.map((appt) => (
                    <tr key={appt._id}>
                      <td className="px-3 py-3 text-xs font-bold text-med-primary">
                        {appt.appointmentCode}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold">
                          Dr. {appt.doctor?.user?.fullName}
                        </div>
                        <div className="text-xs text-med-muted">
                          {appt.doctor?.specialization?.name}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {formatDateShort(appt.appointmentDate)} &middot;{" "}
                        {formatTime12h(appt.appointmentTime)}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={appt.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-med-muted">
              No appointments booked by this patient yet.
            </p>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
