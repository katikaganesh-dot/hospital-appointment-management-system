import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import LoadingSpinner from "../../components/LoadingSpinner";

export default function DoctorAvailabilityPage() {
  const { showToast } = useToast();
  const [isAvailable, setIsAvailable] = useState(true);
  const [schedule, setSchedule] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get("/doctor/availability")
      .then((res) => {
        setIsAvailable(Boolean(res.data.data.isAvailable));
        setSchedule(res.data.data.schedule || []);
      })
      .catch((err) => {
        showToast(extractErrorMessage(err, "Unable to load schedule."), "danger");
      })
      .finally(() => setLoading(false));
  }, []);

  const updateDay = (idx, field, value) => {
    setSchedule((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiClient.put("/doctor/availability", {
        isAvailable,
        schedule,
      });
      showToast(res.data.message, "success");
    } catch (err) {
      showToast(extractErrorMessage(err, "Failed to save schedule."), "danger");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading schedule..." />;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-med-navy">
            Manage Consultation Availability
          </h1>
          <p className="text-xs sm:text-sm text-med-muted">
            Configure your active working days, consultation hours, and slot duration.
          </p>
        </div>
        <Link
          to="/doctor/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
      </div>

      <form onSubmit={handleSave} className="med-card p-5 sm:p-6">
        <div className="rounded-xl border border-med-border bg-slate-50 p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-bold text-sm text-med-navy">
              Global Booking Availability
            </div>
            <div className="text-xs text-med-muted">
              Uncheck to temporarily pause new patient bookings across all days.
            </div>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer text-sm font-semibold">
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 text-med-primary"
            />
            Accepting Appointments
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-med-muted">
              <tr>
                <th className="px-3 py-2.5 text-left">Working Day</th>
                <th className="px-3 py-2.5 text-left">Active</th>
                <th className="px-3 py-2.5 text-left">Start Time</th>
                <th className="px-3 py-2.5 text-left">End Time</th>
                <th className="px-3 py-2.5 text-left">Slot Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-med-border">
              {schedule.map((row, idx) => (
                <tr key={row.dayOfWeek}>
                  <td className="px-3 py-3 font-semibold">{row.dayName}</td>
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={row.isActive}
                      onChange={(e) => updateDay(idx, "isActive", e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-med-primary"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="time"
                      value={row.startTime}
                      onChange={(e) => updateDay(idx, "startTime", e.target.value)}
                      className="input-med py-1.5 text-xs w-32"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="time"
                      value={row.endTime}
                      onChange={(e) => updateDay(idx, "endTime", e.target.value)}
                      className="input-med py-1.5 text-xs w-32"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <select
                      value={row.slotDurationMinutes}
                      onChange={(e) =>
                        updateDay(idx, "slotDurationMinutes", Number(e.target.value))
                      }
                      className="input-med py-1.5 text-xs w-36"
                    >
                      {[15, 20, 30, 45, 60].map((dur) => (
                        <option key={dur} value={dur}>
                          {dur} minutes
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <button type="submit" disabled={saving} className="btn-med-primary px-6">
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Availability Schedule"}
          </button>
        </div>
      </form>
    </div>
  );
}
