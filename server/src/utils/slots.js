const crypto = require("crypto");
const { Appointment, DoctorAvailability } = require("../models");

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toLocalIsoDate(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseDateOnly(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dateObj = new Date(year, month - 1, day);
  if (
    dateObj.getFullYear() !== year ||
    dateObj.getMonth() !== month - 1 ||
    dateObj.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day, iso: trimmed, dateObj };
}

function parseTimeStr(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return null;
  const trimmed = timeStr.trim();
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return {
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
    hhmm: `${pad2(hours)}:${pad2(minutes)}`,
  };
}

function getSchemaWeekday(dateObj) {
  return (dateObj.getDay() + 6) % 7;
}

function format12Hour(hours, minutes) {
  const period = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${pad2(h12)}:${pad2(minutes)} ${period}`;
}

function generatePrefixedCode(prefix) {
  const now = new Date();
  const datePart = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const randPart = crypto.randomBytes(3).toString("hex").slice(0, 5).toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

function generateAppointmentCode() {
  return generatePrefixedCode("APT");
}

async function generateTimeSlotsForDate(doctorId, targetDateStr) {
  const parsed = parseDateOnly(targetDateStr);
  if (!parsed) return [];

  const now = new Date();
  const todayStr = toLocalIsoDate(now);
  if (parsed.iso < todayStr) {
    return [];
  }

  const dayOfWeek = getSchemaWeekday(parsed.dateObj);
  const availability = await DoctorAvailability.findOne({
    doctor: doctorId,
    dayOfWeek,
    isActive: true,
  }).lean();

  if (!availability) {
    return [];
  }

  const startParsed = parseTimeStr(availability.startTime);
  const endParsed = parseTimeStr(availability.endTime);
  if (!startParsed || !endParsed) {
    return [];
  }

  const bookedAppointments = await Appointment.find({
    doctor: doctorId,
    appointmentDate: parsed.iso,
    status: { $in: Appointment.ACTIVE_SLOT_STATUSES },
  })
    .select("appointmentTime")
    .lean();

  const bookedTimes = new Set(
    bookedAppointments.map((appt) => String(appt.appointmentTime).slice(0, 5))
  );

  const slots = [];
  const step = Number(availability.slotDurationMinutes) || 30;
  let currentMinutes = startParsed.totalMinutes;
  const endMinutes = endParsed.totalMinutes;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  while (currentMinutes + step <= endMinutes) {
    const h = Math.floor(currentMinutes / 60);
    const m = currentMinutes % 60;
    const slotTimeStr = `${pad2(h)}:${pad2(m)}`;
    const slotLabel = format12Hour(h, m);
    const isPastToday = parsed.iso === todayStr && currentMinutes <= nowMinutes;
    const isBooked = bookedTimes.has(slotTimeStr);

    let reason = "";
    if (isPastToday) {
      reason = "Past time";
    } else if (isBooked) {
      reason = "Booked";
    }

    slots.push({
      time: slotTimeStr,
      label: slotLabel,
      available: !(isPastToday || isBooked),
      reason,
    });

    currentMinutes += step;
  }

  return slots;
}

module.exports = {
  toLocalIsoDate,
  parseDateOnly,
  parseTimeStr,
  getSchemaWeekday,
  format12Hour,
  generatePrefixedCode,
  generateAppointmentCode,
  generateTimeSlotsForDate,
};
