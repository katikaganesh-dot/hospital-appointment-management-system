import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Download, Printer, Hospital } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import {
  formatDateLong,
  formatDateTime,
  formatTime12h,
} from "../../utils/formatters";
import StatusBadge from "../../components/StatusBadge";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function AppointmentReceiptPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiClient
      .get(`/patient/appointments/${id}/receipt`)
      .then((res) => {
        if (active) setData(res.data.data);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, "Unable to load receipt."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const downloadReceiptFile = () => {
    const el = document.getElementById("receipt-card");
    if (!el || !data?.appointment) return;
    const htmlDoc = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>Receipt ${data.appointment.appointmentCode}</title>
<style>body{padding:2rem;font-family:system-ui,sans-serif;background:#fff;color:#0f2942;max-width:780px;margin:auto;}table{width:100%;border-collapse:collapse;}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left;}th{background:#f8fafc;width:35%;}</style>
</head><body>${el.innerHTML}</body></html>`;
    const blob = new Blob([htmlDoc], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `receipt_${data.appointment.appointmentCode}.html`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingSpinner label="Loading receipt..." />;
  if (error || !data?.appointment) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="med-card p-8">
          <p className="text-sm text-rose-600 mb-4">{error || "Receipt not found."}</p>
          <Link to="/patient/appointments" className="btn-med-primary">
            Back to Appointments
          </Link>
        </div>
      </div>
    );
  }

  const { appointment: appt, hospital } = data;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10">
      <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-6">
        <Link
          to="/patient/appointments"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-med-navy hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Appointments
        </Link>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={downloadReceiptFile}
            className="btn-med-outline py-2 text-xs"
          >
            <Download className="h-4 w-4" />
            Download Receipt (.html)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-med-primary py-2 text-xs"
          >
            <Printer className="h-4 w-4" />
            Print / Save as PDF
          </button>
        </div>
      </div>

      <div id="receipt-card" className="med-card p-6 sm:p-10 mx-auto">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-med-border pb-6 mb-6">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-med-primary text-white">
                <Hospital className="h-5 w-5" />
              </span>
              <h1 className="text-xl font-bold text-med-navy">{hospital?.name}</h1>
            </div>
            <div className="text-xs text-med-muted">{hospital?.address}</div>
            <div className="text-xs text-med-muted">
              {hospital?.phone} &middot; {hospital?.email}
            </div>
          </div>

          <div className="sm:text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-med-muted">
              Appointment Receipt
            </div>
            <div className="text-lg font-extrabold text-med-primary mb-1">
              {appt.appointmentCode}
            </div>
            <StatusBadge status={appt.status} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6 text-sm">
          <div>
            <h2 className="text-xs font-bold uppercase text-med-muted mb-1.5">
              Patient Details
            </h2>
            <div className="font-semibold">{appt.patient?.user?.fullName}</div>
            <div className="text-xs text-med-muted">{appt.patient?.user?.email}</div>
            <div className="text-xs text-med-muted">{appt.patient?.user?.phone}</div>
            <div className="text-xs text-med-muted">
              {appt.patient?.gender}, Age {appt.patient?.age}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase text-med-muted mb-1.5">
              Consulting Doctor
            </h2>
            <div className="font-semibold">Dr. {appt.doctor?.user?.fullName}</div>
            <div className="text-xs font-semibold text-med-primary">
              {appt.doctor?.specialization?.name}
            </div>
            <div className="text-xs text-med-muted">{appt.doctor?.qualification}</div>
          </div>
        </div>

        <div className="overflow-x-auto mb-6">
          <table className="w-full text-sm border border-med-border">
            <tbody className="divide-y divide-med-border">
              <tr>
                <th className="bg-slate-50 px-4 py-3 text-left font-semibold w-1/3">
                  Appointment Date
                </th>
                <td className="px-4 py-3">{formatDateLong(appt.appointmentDate)}</td>
              </tr>
              <tr>
                <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                  Appointment Time
                </th>
                <td className="px-4 py-3">{formatTime12h(appt.appointmentTime)}</td>
              </tr>
              <tr>
                <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                  Booked On
                </th>
                <td className="px-4 py-3">{formatDateTime(appt.bookingDate)}</td>
              </tr>
              <tr>
                <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                  Reason for Visit
                </th>
                <td className="px-4 py-3">{appt.reason}</td>
              </tr>
              {appt.doctorNotes && (
                <tr>
                  <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                    Doctor Notes
                  </th>
                  <td className="px-4 py-3">{appt.doctorNotes}</td>
                </tr>
              )}
              <tr>
                <th className="bg-slate-50 px-4 py-3 text-left font-semibold">
                  Consultation Fee
                </th>
                <td className="px-4 py-3 font-bold">
                  &#8377;{Number(appt.doctor?.consultationFee || 0).toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="border-t border-med-border pt-4 flex flex-wrap justify-between gap-2 text-xs text-med-muted">
          <span>Please arrive 10 minutes prior to your scheduled consultation slot.</span>
          <span>Generated electronically by {hospital?.name}</span>
        </div>
      </div>
    </div>
  );
}
