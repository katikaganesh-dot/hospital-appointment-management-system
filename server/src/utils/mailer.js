const nodemailer = require("nodemailer");

async function sendAppointmentNotification(config, appointment, eventType) {
  const patientUser = appointment?.patient?.user;
  const doctorUser = appointment?.doctor?.user;
  const specName =
    appointment?.doctor?.department?.name ||
    appointment?.doctor?.specialization?.name ||
    "";
  if (!patientUser || !doctorUser) return false;

  const hospitalName = config.hospitalName || "MediCare Plus Hospital";
  const subjectMap = {
    booked: `[${hospitalName}] Appointment Request Received (${appointment.appointmentCode})`,
    confirmed: `[${hospitalName}] Appointment Confirmed (${appointment.appointmentCode})`,
    rejected: `[${hospitalName}] Appointment Request Declined (${appointment.appointmentCode})`,
    cancelled: `[${hospitalName}] Appointment Cancelled (${appointment.appointmentCode})`,
    completed: `[${hospitalName}] Consultation Completed (${appointment.appointmentCode})`,
  };
  const subject =
    subjectMap[eventType] ||
    `[${hospitalName}] Appointment Update (${appointment.appointmentCode})`;

  const body =
    `Dear ${patientUser.fullName},\n\n` +
    `Your appointment (${appointment.appointmentCode}) with Dr. ${doctorUser.fullName} ` +
    `(${specName}) is currently marked as: ${appointment.status}.\n\n` +
    `Date: ${appointment.appointmentDate}\n` +
    `Time: ${appointment.appointmentTime}\n` +
    `Reason: ${appointment.reason}\n\n` +
    `Thank you,\n${hospitalName}`;

  if (config.mailSuppressSend) {
    if (!config.isTest) {
      console.info(
        `Notification [${eventType}] to ${patientUser.email}: ${subject}`
      );
    }
    return true;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: config.mailServer,
      port: config.mailPort,
      secure: config.mailPort === 465,
      auth: {
        user: config.mailUsername,
        pass: config.mailPassword,
      },
      tls: config.mailUseTls ? { rejectUnauthorized: false } : undefined,
    });

    await transporter.sendMail({
      from: config.mailDefaultSender,
      to: patientUser.email,
      subject,
      text: body,
    });
    return true;
  } catch (err) {
    console.warn("Failed to send email notification:", err.message);
    return false;
  }
}

module.exports = {
  sendAppointmentNotification,
};
