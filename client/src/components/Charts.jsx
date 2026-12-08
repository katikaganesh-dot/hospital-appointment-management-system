export function DoughnutChart({ data }) {
  const items = [
    { label: "Pending", value: data?.Pending || 0, color: "#f59e0b" },
    { label: "Confirmed", value: data?.Confirmed || 0, color: "#0d6efd" },
    { label: "Completed", value: data?.Completed || 0, color: "#10b981" },
    { label: "Cancelled", value: data?.Cancelled || 0, color: "#64748b" },
    { label: "Rejected", value: data?.Rejected || 0, color: "#ef4444" },
  ];

  const total = items.reduce((acc, i) => acc + i.value, 0);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-44 w-44">
        <svg viewBox="0 0 150 150" className="h-full w-full -rotate-90">
          <circle
            cx="75"
            cy="75"
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="20"
          />
          {total > 0 &&
            items.map((item) => {
              if (!item.value) return null;
              const seg = (item.value / total) * circumference;
              const el = (
                <circle
                  key={item.label}
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke={item.color}
                  strokeWidth="20"
                  strokeDasharray={`${seg} ${circumference - seg}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += seg;
              return el;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold text-med-navy">{total}</span>
          <span className="text-[11px] font-medium text-med-muted">Total</span>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="text-med-muted">
              {item.label}: <strong className="text-med-navy">{item.value}</strong>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BarChart({ labels = [], values = [], color = "#0d6efd" }) {
  const maxVal = Math.max(1, ...values);

  return (
    <div className="space-y-3">
      {labels.map((label, idx) => {
        const val = values[idx] || 0;
        const pct = Math.round((val / maxVal) * 100);
        return (
          <div key={label} className="space-y-1">
            <div className="flex justify-between text-xs font-medium">
              <span className="text-med-navy truncate pr-2">{label}</span>
              <span className="font-bold text-med-navy">{val}</span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  backgroundColor: color,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
