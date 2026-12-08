import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Pill, FileHeart, CreditCard, CheckCircle2 } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatDateShort, formatDateTime } from "../../utils/formatters";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function PatientRecordsAndPaymentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const activeTab = searchParams.get("tab") || "prescriptions";

  const [prescriptions, setPrescriptions] = useState([]);
  const [records, setRecords] = useState([]);
  const [payments, setPayments] = useState([]);
  const [payMethodById, setPayMethodById] = useState({});
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rxRes, mrRes, payRes] = await Promise.all([
        apiClient.get("/patient/prescriptions"),
        apiClient.get("/patient/medical-records"),
        apiClient.get("/patient/payments"),
      ]);
      setPrescriptions(rxRes.data.data.prescriptions || []);
      setRecords(mrRes.data.data.records || []);
      setPayments(payRes.data.data.payments || []);
    } catch (err) {
      showToast(extractErrorMessage(err, "Unable to load records."), "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handlePay = async (paymentId) => {
    try {
      const paymentMethod = payMethodById[paymentId] || "UPI";
      const res = await apiClient.post(`/patient/payments/${paymentId}/pay`, {
        paymentMethod,
      });
      showToast(res.data.message, "success");
      loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err, "Payment failed."), "danger");
    }
  };

  if (loading) return <LoadingSpinner label="Loading medical records & payments..." />;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Prescriptions, Medical Records &amp; Payments
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Access your clinical prescriptions, diagnostic notes, and consultation payments.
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "prescriptions", label: `Prescriptions (${prescriptions.length})`, icon: Pill },
          { key: "records", label: `Medical Records (${records.length})`, icon: FileHeart },
          { key: "payments", label: `Payments (${payments.length})`, icon: CreditCard },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSearchParams({ tab: tab.key })}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-med-primary text-white shadow-sm"
                  : "bg-white border border-med-border text-med-navy hover:bg-med-light"
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === "prescriptions" && (
        <div className="space-y-4">
          {prescriptions.length > 0 ? (
            prescriptions.map((rx) => (
              <div key={rx._id} className="med-card p-6 space-y-3">
                <div className="flex flex-wrap justify-between items-start gap-2 border-b border-med-border pb-3">
                  <div>
                    <span className="text-xs font-bold text-med-primary">
                      {rx.prescriptionCode}
                    </span>
                    <h3 className="text-lg font-bold text-med-navy">
                      {rx.diagnosis}
                    </h3>
                    <p className="text-xs text-med-muted">
                      Dr. {rx.doctor?.user?.fullName} ({rx.doctor?.department?.name}) &middot; Issued{" "}
                      {formatDateTime(rx.issuedAt)}
                    </p>
                  </div>
                  {rx.followUpDate && (
                    <span className="rounded-lg bg-blue-50 px-3 py-1 text-xs font-semibold text-med-primary">
                      Follow-up: {formatDateShort(rx.followUpDate)}
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border border-med-border">
                    <thead className="bg-slate-50 uppercase text-med-muted">
                      <tr>
                        <th className="px-3 py-2 text-left">Medication</th>
                        <th className="px-3 py-2 text-left">Dosage</th>
                        <th className="px-3 py-2 text-left">Frequency</th>
                        <th className="px-3 py-2 text-left">Days</th>
                        <th className="px-3 py-2 text-left">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-med-border">
                      {(rx.medications || []).map((m, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-semibold">{m.name}</td>
                          <td className="px-3 py-2">{m.dosage}</td>
                          <td className="px-3 py-2">{m.frequency}</td>
                          <td className="px-3 py-2">{m.durationDays}</td>
                          <td className="px-3 py-2 text-med-muted">
                            {m.instructions || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {rx.advice && (
                  <p className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3">
                    <strong>Doctor Advice:</strong> {rx.advice}
                  </p>
                )}
              </div>
            ))
          ) : (
            <div className="med-card p-10 text-center text-sm text-med-muted">
              No prescriptions issued yet.
            </div>
          )}
        </div>
      )}

      {activeTab === "records" && (
        <div className="space-y-4">
          {records.length > 0 ? (
            records.map((rec) => (
              <div key={rec._id} className="med-card p-6 space-y-2">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-med-primary mr-2">
                      {rec.recordType}
                    </span>
                    <span className="text-xs font-bold text-med-muted">
                      {rec.recordCode}
                    </span>
                    <h3 className="text-base font-bold text-med-navy mt-1">
                      {rec.title}
                    </h3>
                  </div>
                  <span className="text-xs text-med-muted">
                    {formatDateTime(rec.recordedAt)}
                  </span>
                </div>
                <p className="text-xs text-slate-700">{rec.summary}</p>
                {rec.vitals &&
                  (rec.vitals.bloodPressure ||
                    rec.vitals.heartRateBpm ||
                    rec.vitals.temperatureC ||
                    rec.vitals.weightKg) && (
                    <div className="flex flex-wrap gap-3 pt-2 text-xs text-med-navy">
                      {rec.vitals.bloodPressure && (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1">
                          BP: <strong>{rec.vitals.bloodPressure}</strong>
                        </span>
                      )}
                      {rec.vitals.heartRateBpm && (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1">
                          HR: <strong>{rec.vitals.heartRateBpm} bpm</strong>
                        </span>
                      )}
                      {rec.vitals.temperatureC && (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1">
                          Temp: <strong>{rec.vitals.temperatureC} &deg;C</strong>
                        </span>
                      )}
                      {rec.vitals.weightKg && (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1">
                          Weight: <strong>{rec.vitals.weightKg} kg</strong>
                        </span>
                      )}
                    </div>
                  )}
              </div>
            ))
          ) : (
            <div className="med-card p-10 text-center text-sm text-med-muted">
              No medical records found yet.
            </div>
          )}
        </div>
      )}

      {activeTab === "payments" && (
        <div className="med-card p-4 sm:p-6">
          {payments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-med-muted">
                  <tr>
                    <th className="px-3 py-2.5 text-left">Payment Code</th>
                    <th className="px-3 py-2.5 text-left">Appointment</th>
                    <th className="px-3 py-2.5 text-left">Amount</th>
                    <th className="px-3 py-2.5 text-left">Status</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-med-border">
                  {payments.map((pay) => (
                    <tr key={pay._id}>
                      <td className="px-3 py-3 text-xs font-bold text-med-primary">
                        {pay.paymentCode}
                        {pay.transactionRef && (
                          <div className="text-[11px] font-normal text-med-muted">
                            Ref: {pay.transactionRef}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <div className="font-semibold">
                          Dr. {pay.doctor?.user?.fullName}
                        </div>
                        <div className="text-med-muted">
                          {pay.appointment?.appointmentCode} &middot;{" "}
                          {formatDateShort(pay.appointment?.appointmentDate)}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-bold">
                        &#8377;{Number(pay.amount).toFixed(2)}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            pay.status === "Paid"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : pay.status === "Pending"
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {pay.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        {pay.status === "Pending" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={payMethodById[pay._id] || "UPI"}
                              onChange={(e) =>
                                setPayMethodById((prev) => ({
                                  ...prev,
                                  [pay._id]: e.target.value,
                                }))
                              }
                              className="input-med py-1 px-2 text-xs w-28"
                            >
                              {["UPI", "Card", "NetBanking", "Cash", "Insurance"].map(
                                (m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                )
                              )}
                            </select>
                            <button
                              type="button"
                              onClick={() => handlePay(pay._id)}
                              className="btn-med-primary py-1 px-3 text-xs"
                            >
                              Pay Now
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {pay.paymentMethod}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-med-muted">
              No payment records yet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
