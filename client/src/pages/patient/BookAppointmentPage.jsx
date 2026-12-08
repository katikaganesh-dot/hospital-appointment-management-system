import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, CalendarCheck } from "lucide-react";
import apiClient, { extractErrorMessage } from "../../api/client";
import { useToast } from "../../context/ToastContext";
import { formatTime12h, todayIso } from "../../utils/formatters";
import DoctorAvatar from "../../components/DoctorAvatar";
import LoadingSpinner from "../../components/LoadingSpinner";

const bookingSchema = z.object({
  appointmentDate: z
    .string()
    .min(1, "Please select an appointment date.")
    .refine((v) => v >= todayIso(), "Cannot book an appointment in the past."),
  appointmentTime: z.string().min(1, "Please select an available time slot."),
  reason: z
    .string()
    .min(5, "Please describe the reason for your visit (5-1000 characters).")
    .max(1000, "Reason cannot exceed 1000 characters."),
});

export default function BookAppointmentPage() {
  const { doctorId } = useParams();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState(null);
  const [availabilities, setAvailabilities] = useState([]);
  const [loadingDoctor, setLoadingDoctor] = useState(true);

  const [slots, setSlots] = useState([]);
  const [slotsMessage, setSlotsMessage] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      appointmentDate: todayIso(),
      appointmentTime: "",
      reason: "",
    },
  });

  const selectedDate = watch("appointmentDate");
  const selectedTime = watch("appointmentTime");

  useEffect(() => {
    let active = true;
    apiClient
      .get(`/doctors/${doctorId}`)
      .then((res) => {
        if (!active) return;
        setDoctor(res.data.data.doctor);
        setAvailabilities(res.data.data.availabilities || []);
      })
      .catch((err) => {
        showToast(extractErrorMessage(err, "Doctor not found."), "danger");
        navigate("/patient/doctors");
      })
      .finally(() => {
        if (active) setLoadingDoctor(false);
      });
    return () => {
      active = false;
    };
  }, [doctorId]);

  useEffect(() => {
    if (!doctor || !selectedDate) return;
    let active = true;
    setValue("appointmentTime", "");
    setLoadingSlots(true);

    apiClient
      .get(`/doctors/${doctorId}/slots`, { params: { date: selectedDate } })
      .then((res) => {
        if (!active) return;
        setSlots(res.data.slots || []);
        setSlotsMessage(res.data.message || "");
      })
      .catch((err) => {
        if (!active) return;
        setSlots([]);
        setSlotsMessage(extractErrorMessage(err, "Unable to load slots."));
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [doctor, doctorId, selectedDate, setValue]);

  const onSubmit = async (values) => {
    try {
      const res = await apiClient.post("/patient/appointments", {
        doctorId,
        appointmentDate: values.appointmentDate,
        appointmentTime: values.appointmentTime,
        reason: values.reason,
      });
      showToast(res.data.message, "success");
      navigate("/patient/appointments");
    } catch (err) {
      const msg = extractErrorMessage(err, "Unable to book appointment.");
      showToast(msg, "danger");
      // Refresh slots if slot conflict occurred
      if (err?.response?.status === 409) {
        apiClient
          .get(`/doctors/${doctorId}/slots`, { params: { date: selectedDate } })
          .then((r) => setSlots(r.data.slots || []))
          .catch(() => {});
      }
    }
  };

  if (loadingDoctor) return <LoadingSpinner label="Loading doctor schedule..." />;
  if (!doctor) return null;

  const anyAvailable = slots.some((s) => s.available);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <Link
        to="/patient/doctors"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-med-primary hover:underline mb-5"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Doctors
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Doctor Summary Card */}
        <div className="lg:col-span-4">
          <div className="med-card p-6">
            <div className="flex flex-col items-center text-center mb-4">
              <DoctorAvatar
                src={doctor.profilePhoto}
                alt={`Dr. ${doctor.user?.fullName}`}
                size="lg"
              />
              <h2 className="text-xl font-bold text-med-navy mt-3">
                Dr. {doctor.user?.fullName}
              </h2>
              <span className="mt-1 inline-block rounded-lg bg-blue-50 px-3 py-0.5 text-xs font-semibold text-med-primary">
                {doctor.specialization?.name}
              </span>
            </div>

            <hr className="border-med-border my-4" />

            <div className="space-y-2 text-xs">
              <div>
                <strong>Qualification:</strong> {doctor.qualification}
              </div>
              <div>
                <strong>Experience:</strong> {doctor.experienceYears} Years
              </div>
              <div>
                <strong>Consultation Fee:</strong> &#8377;
                {Number(doctor.consultationFee).toFixed(2)}
              </div>
            </div>

            <hr className="border-med-border my-4" />

            <h3 className="text-xs font-bold uppercase text-med-muted mb-2.5">
              Weekly Consultation Hours
            </h3>
            {availabilities.length > 0 ? (
              <ul className="space-y-1.5 text-xs">
                {availabilities.map((a) => (
                  <li key={a._id || a.dayOfWeek} className="flex justify-between">
                    <span className="font-semibold">{a.dayName}</span>
                    <span className="text-med-muted">
                      {formatTime12h(a.startTime)} - {formatTime12h(a.endTime)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-rose-600">
                No active working hours configured by this doctor.
              </p>
            )}
          </div>
        </div>

        {/* Booking Form */}
        <div className="lg:col-span-8">
          <div className="med-card p-6 sm:p-8">
            <h1 className="text-2xl font-bold text-med-navy mb-1">
              Schedule Your Consultation
            </h1>
            <p className="text-xs text-med-muted mb-6">
              Choose a date, pick an open time slot, and provide the reason for your visit.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div>
                <label className="block text-sm font-semibold mb-1.5">
                  1. Select Appointment Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  min={todayIso()}
                  {...register("appointmentDate")}
                  className="input-med max-w-xs"
                />
                {errors.appointmentDate && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.appointmentDate.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">
                  2. Select Available Time Slot <span className="text-rose-500">*</span>
                </label>

                {loadingSlots ? (
                  <div className="flex items-center gap-2 text-xs text-med-muted py-3">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-200 border-t-med-primary" />
                    Loading available slots...
                  </div>
                ) : slots.length > 0 ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                      {slots.map((slot) => {
                        const isSelected = selectedTime === slot.time;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={!slot.available}
                            title={!slot.available ? slot.reason || "Unavailable" : ""}
                            onClick={() =>
                              setValue("appointmentTime", slot.time, {
                                shouldValidate: true,
                              })
                            }
                            className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition min-h-[42px] ${
                              !slot.available
                                ? "border-slate-200 bg-slate-100 text-slate-400 line-through cursor-not-allowed"
                                : isSelected
                                ? "border-med-primary bg-med-primary text-white shadow-md shadow-blue-500/25"
                                : "border-blue-200 bg-white text-med-navy hover:bg-med-light hover:border-med-primary"
                            }`}
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-xs text-med-muted">
                      {anyAvailable
                        ? "Click an available slot above to select it."
                        : "All consultation slots on this date are booked or in the past."}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-rose-600 py-2">
                    {slotsMessage ||
                      `No consultation slots available on ${selectedDate}. Try another working day.`}
                  </p>
                )}

                {errors.appointmentTime && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.appointmentTime.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5">
                  3. Reason for Appointment <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  {...register("reason")}
                  className="input-med"
                  placeholder="Briefly describe your symptoms or purpose of consultation..."
                />
                {errors.reason && (
                  <p className="mt-1 text-xs text-rose-600">{errors.reason.message}</p>
                )}
              </div>

              <div className="flex justify-end gap-2.5">
                <Link
                  to="/patient/doctors"
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-med-navy hover:bg-slate-50"
                >
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={isSubmitting || !selectedTime}
                  className="btn-med-primary px-5 py-2.5"
                >
                  <CalendarCheck className="h-4 w-4" />
                  {isSubmitting ? "Booking..." : "Confirm Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
