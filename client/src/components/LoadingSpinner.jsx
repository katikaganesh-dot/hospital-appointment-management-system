export default function LoadingSpinner({ label = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-med-muted">
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-200 border-t-med-primary mb-3" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}
