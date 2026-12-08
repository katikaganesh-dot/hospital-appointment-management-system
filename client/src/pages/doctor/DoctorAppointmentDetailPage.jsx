import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  ClipboardCheck,
  Pill,
  FileHeart,
  Trash2,
} from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateLong, formatTime12h } from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function DoctorAppointmentDetailPage() {
  const { id } = useParams();
  const { showToast } = useToast();

  const [appointment, setAppointment] = useState(null);
  const [prescription, setPrescription] = useState(null);
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [doctorNotes, setDoctorNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Prescription form state
  const [diagnosis, setDiagnosis] = useState("");
  const [medName, setMedName] = useState("");
  const [medDosage, setMedDosage] = useState("");
  const [medFrequency, setMedFrequency] = useState("");
  const [medDays, setMedDays] = useState(5);
  const [rxAdvice, setRxAdvice] = useState("");

  // Medical Record form state
  const [recordType, setRecordType] = useState("Consultation Note");
  const [recordTitle, setRecordTitle] = useState("");
  const [recordSummary, setRecordSummary] = useState("");
  const [bp, setBp] = useState("");
  const [hr, setHr] = useState("");

  const loadDetail = async () => {
    try {
      const res = await apiClient.get(`/doctor/appointments/${id}`);
      const { appointment: appt, prescription: rx, medicalRecords: mrs } =
        res.data.data;
      setAppointment(appt);
      setPrescription(rx);
      setMedicalRecords(mrs || []);
      setDoctorNotes(appt.doctorNotes || "");
      if (rx) {
        setDiagnosis(rx.diagnosis || "");
        setRxAdvice(rx.advice || "");
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to load appointment."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const handleAction = async (action) => {
    if (action === "reject" && !window.confirm("Reject this appointment request?")) {
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiClient.patch(`/doctor/appointments/${id}/status`, {
        action,
        doctorNotes,
      });
      showToast(res.data.message, "success");
      await loadDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, "Action failed."), "danger");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePrescription = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post("/doctor/prescriptions", {
        appointmentId: id,
        diagnosis,
        medications: [
          {
            name: medName,
            dosage: medDosage,
            frequency: medFrequency,
            durationDays: Number(medDays) || 5,
          },
        ],
        advice: rxAdvice,
      });
      showToast(res.data.message, "success");
      setMedName("");
      setMedDosage("");
      setMedFrequency("");
      await loadDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to save prescription."), "danger");
    }
  };

  const handleCreateMedicalRecord = async (e) => {
    e.preventDefault();
    try {
      const res = await apiClient.post("/doctor/medical-records", {
        appointmentId: id,
        recordType,
        title: recordTitle,
        summary: recordSummary,
        vitals: {
          bloodPressure: bp,
          heartRateBpm: hr ? Number(hr) : null,
        },
      });
      showToast(res.data.message, "success");
      setRecordTitle("");
      setRecordSummary("");
      setBp("");
      setHr("");
      await loadDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to save medical record."), "danger");
    }
  };

  const handleDeleteRecord = async (recId) => {
    try {
      await apiClient.delete(`/doctor/medical-records/${recId}`);
      showToast("Medical record deleted.", "success");
      await loadDetail();
    } catch (err) {
      showToast(extractErrorMessage(err, "Delete failed."), "danger");
    }
  };

  if (loading) return <LoadingSpinner label="Loading appointment..." />;
  if (error || !appointment) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="med-card p-8">
          <p className="text-sm text-rose-600 mb-4">{error || "Appointment not found."}</p>
          <Link to="/doctor/appointments" className="btn-med-primary">
            Back to Appointments
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <Link
        to="/doctor/appointments"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-med-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Appointments
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 med-card p-6">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <span className="text-xs font-bold uppercase text-med-muted">
                Appointment Details
              </span>
              <h1 className="text-2xl font-bold text-med-navy">
                {appointment.appointmentCode}
              </h1>
            </div>
            <StatusBadge status={appointment.status} />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm border border-med-border">
              <tbody className="divide-y divide-med-border">
                <tr>
                  <th className="bg-slate-50 px-4 py-3 text-left font-semibold w-1/3">
                    Date &amp; Time
                  </th>
                  <td className="px-4 py-3">
                    {formatDateLong(appointment.appointmentDate)} at{" "}
                    {formatTime12h(appointment.appointmentTime)}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                    Patient Name
                  </th>
                  <td className="px-4 py-3 font-semibold">
                    {appointment.patient?.user?.fullName}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                    Age / Gender / Blood
                  </th>
                  <td className="px-4 py-3">
                    {appointment.patient?.age} yrs &middot;{" "}
                    {appointment.patient?.gender} &middot;{" "}
                    {appointment.patient?.bloodGroup || "N/A"}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                    Contact
                  </th>
                  <td className="px-4 py-3">
                    {appointment.patient?.user?.phone} &middot;{" "}
                    {appointment.patient?.user?.email}
                  </td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                    Reason for Visit
                  </th>
                  <td className="px-4 py-3">{appointment.reason}</td>
                </tr>
                <tr>
                  <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                    Doctor Notes
                  </th>
                  <td className="px-4 py-3">
                    {appointment.doctorNotes || "No notes added yet."}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="med-card p-6">
            <h2 className="text-lg font-bold text-med-navy mb-4">
              Update Appointment
            </h2>
            {appointment.status === "Pending" ||
            appointment.status === "Confirmed" ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold mb-1.5">
                    Consultation / Clinical Notes
                  </label>
                  <textarea
                    rows={4}
                    value={doctorNotes}
                    onChange={(e) => setDoctorNotes(e.target.value)}
                    className="input-med"
                    placeholder="Add instructions, observations, or follow-up notes..."
                  />
                </div>
                <div className="space-y-2.5">
                  {appointment.status === "Pending" ? (
                    <>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction("confirm")}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Accept &amp; Confirm Appointment
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleAction("reject")}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject Request
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleAction("complete")}
                      className="btn-med-primary w-full"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      Mark as Completed
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-900">
                This appointment is currently{" "}
                <strong>{appointment.status}</strong> and requires no further status updates.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Prescriptions & Medical Records CRUD */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="med-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-med-navy flex items-center gap-2">
            <Pill className="h-5 w-5 text-med-primary" />
            Prescription
          </h2>
          {prescription ? (
            <div className="rounded-xl border border-med-border bg-slate-50 p-4 space-y-2 text-xs">
              <div className="font-bold text-med-primary">
                {prescription.prescriptionCode} — {prescription.diagnosis}
              </div>
              <ul className="list-disc pl-5 space-y-1">
                {(prescription.medications || []).map((m, idx) => (
                  <li key={idx}>
                    <strong>{m.name}</strong> ({m.dosage}, {m.frequency}, {m.durationDays} days)
                  </li>
                ))}
              </ul>
              {prescription.advice && (
                <p className="text-med-muted">Advice: {prescription.advice}</p>
              )}
            </div>
          ) : (
            <form onSubmit={handleCreatePrescription} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Diagnosis (e.g., Seasonal Viral Fever)"
                className="input-med text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="Medication Name"
                  className="input-med text-xs"
                />
                <input
                  type="text"
                  required
                  value={medDosage}
                  onChange={(e) => setMedDosage(e.target.value)}
                  placeholder="Dosage (e.g., 500 mg)"
                  className="input-med text-xs"
                />
                <input
                  type="text"
                  required
                  value={medFrequency}
                  onChange={(e) => setMedFrequency(e.target.value)}
                  placeholder="Frequency (e.g., Twice daily)"
                  className="input-med text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={medDays}
                  onChange={(e) => setMedDays(e.target.value)}
                  placeholder="Days"
                  className="input-med text-xs"
                />
              </div>
              <input
                type="text"
                value={rxAdvice}
                onChange={(e) => setRxAdvice(e.target.value)}
                placeholder="Advice / Instructions (optional)"
                className="input-med text-xs"
              />
              <button type="submit" className="btn-med-primary py-2 text-xs">
                Issue Prescription
              </button>
            </form>
          )}
        </div>

        <div className="med-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-med-navy flex items-center gap-2">
            <FileHeart className="h-5 w-5 text-med-primary" />
            Medical Records ({medicalRecords.length})
          </h2>

          {medicalRecords.length > 0 && (
            <div className="space-y-2">
              {medicalRecords.map((rec) => (
                <div
                  key={rec._id}
                  className="rounded-xl border border-med-border p-3 text-xs flex justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-med-navy">
                      {rec.title} ({rec.recordType})
                    </div>
                    <div className="text-med-muted">{rec.summary}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecord(rec._id)}
                    className="text-rose-500 hover:text-rose-700 shrink-0"
                    title="Delete Record"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCreateMedicalRecord} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={recordType}
                onChange={(e) => setRecordType(e.target.value)}
                className="input-med text-xs"
              >
                {[
                  "Consultation Note",
                  "Lab Report",
                  "Diagnosis",
                  "Vital Signs",
                  "Discharge Summary",
                  "Other",
                ].map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={recordTitle}
                onChange={(e) => setRecordTitle(e.target.value)}
                placeholder="Record Title"
                className="input-med text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={bp}
                onChange={(e) => setBp(e.target.value)}
                placeholder="BP (e.g., 120/80 mmHg)"
                className="input-med text-xs"
              />
              <input
                type="number"
                value={hr}
                onChange={(e) => setHr(e.target.value)}
                placeholder="Heart Rate (bpm)"
                className="input-med text-xs"
              />
            </div>
            <textarea
              rows={2}
              required
              value={recordSummary}
              onChange={(e) => setRecordSummary(e.target.value)}
              placeholder="Clinical summary / observations..."
              className="input-med text-xs"
            />
            <button type="submit" className="btn-med-outline py-2 text-xs">
              Add Medical Record
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
