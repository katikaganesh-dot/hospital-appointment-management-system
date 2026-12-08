document.addEventListener("DOMContentLoaded", () => {
  // Auto-dismiss non-persistent alerts after 6 seconds
  const alerts = document.querySelectorAll(".alert.auto-dismiss");
  alerts.forEach((alertEl) => {
    setTimeout(() => {
      const instance = bootstrap.Alert.getOrCreateInstance(alertEl);
      instance.close();
    }, 6000);
  });

  // Dynamic Time Slot Picker on Appointment Booking Page
  const dateInput = document.getElementById("appointment_date");
  const slotContainer = document.getElementById("slot-container");
  const hiddenTimeInput = document.getElementById("appointment_time");
  const slotStatusMessage = document.getElementById("slot-status-message");
  const submitBookingBtn = document.getElementById("submit-booking-btn");

  if (dateInput && slotContainer && hiddenTimeInput) {
    const doctorId = slotContainer.dataset.doctorId;

    const bindSlotButtons = () => {
      const buttons = slotContainer.querySelectorAll(".slot-btn:not(:disabled)");
      buttons.forEach((btn) => {
        btn.addEventListener("click", () => {
          slotContainer.querySelectorAll(".slot-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          hiddenTimeInput.value = btn.dataset.time;
          if (submitBookingBtn) {
            submitBookingBtn.disabled = false;
          }
        });
      });
    };

    bindSlotButtons();

    dateInput.addEventListener("change", async () => {
      const selectedDate = dateInput.value;
      hiddenTimeInput.value = "";
      if (submitBookingBtn) {
        submitBookingBtn.disabled = true;
      }

      if (!selectedDate) {
        slotContainer.innerHTML = "";
        if (slotStatusMessage) {
          slotStatusMessage.textContent = "Select a date to view available slots.";
        }
        return;
      }

      slotContainer.innerHTML =
        '<div class="text-muted small py-2"><span class="spinner-border spinner-border-sm me-2"></span>Loading available slots...</div>';

      try {
        const resp = await fetch(`/api/doctors/${doctorId}/slots?date=${encodeURIComponent(selectedDate)}`);
        const data = await resp.json();

        if (!resp.ok || !data.slots || data.slots.length === 0) {
          slotContainer.innerHTML = "";
          if (slotStatusMessage) {
            slotStatusMessage.textContent = data.message || data.error || "No slots available for this date.";
            slotStatusMessage.className = "small text-danger mt-2";
          }
          return;
        }

        const anyAvailable = data.slots.some((s) => s.available);
        if (slotStatusMessage) {
          slotStatusMessage.textContent = anyAvailable
            ? `Showing consultation slots for ${data.day_name || selectedDate}. Click a slot to select.`
            : "All consultation slots on this date are booked or in the past.";
          slotStatusMessage.className = anyAvailable ? "small text-muted mt-2" : "small text-warning mt-2";
        }

        const grid = document.createElement("div");
        grid.className = "slot-grid";

        data.slots.forEach((slot) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "slot-btn";
          btn.dataset.time = slot.time;
          btn.textContent = slot.label;
          if (!slot.available) {
            btn.disabled = true;
            btn.title = slot.reason || "Unavailable";
          }
          grid.appendChild(btn);
        });

        slotContainer.innerHTML = "";
        slotContainer.appendChild(grid);
        bindSlotButtons();
      } catch (err) {
        slotContainer.innerHTML = "";
        if (slotStatusMessage) {
          slotStatusMessage.textContent = "Unable to load slots right now. Please try again.";
          slotStatusMessage.className = "small text-danger mt-2";
        }
      }
    });
  }

  // Confirmation prompt for destructive or status-changing forms
  document.querySelectorAll("form[data-confirm]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      const msg = form.getAttribute("data-confirm");
      if (msg && !window.confirm(msg)) {
        e.preventDefault();
      }
    });
  });

  // Fallback to default SVG avatar if an uploaded photo is missing after ephemeral redeploy
  document.querySelectorAll("img.doctor-avatar, img.doctor-avatar-sm").forEach((img) => {
    img.addEventListener("error", () => {
      if (!img.dataset.fallbackApplied) {
        img.dataset.fallbackApplied = "true";
        img.src = "/static/images/doctors/default-doctor.svg";
      }
    });
  });
});
