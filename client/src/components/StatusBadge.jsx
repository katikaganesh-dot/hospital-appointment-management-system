const STATUS_STYLES = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  Confirmed: "bg-blue-50 text-blue-800 border-blue-200",
  Completed: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Rejected: "bg-rose-50 text-rose-800 border-rose-200",
  Cancelled: "bg-slate-100 text-slate-700 border-slate-200",
  Active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Inactive: "bg-rose-50 text-rose-800 border-rose-200",
  Paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Failed: "bg-rose-50 text-rose-800 border-rose-200",
  Refunded: "bg-purple-50 text-purple-800 border-purple-200",
};

export default function StatusBadge({ status }) {
  const cls =
    STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {status}
    </span>
  );
}
