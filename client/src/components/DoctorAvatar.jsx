import { resolveDoctorPhotoUrl } from "../api/client";

export default function DoctorAvatar({ src, alt, size = "md" }) {
  const sizeClasses = {
    sm: "h-11 w-11 border-2",
    md: "h-16 w-16 border-[3px]",
    lg: "h-24 w-24 border-[3px]",
  };

  return (
    <img
      src={resolveDoctorPhotoUrl(src)}
      alt={alt || "Doctor"}
      onError={(e) => {
        if (!e.currentTarget.dataset.fallback) {
          e.currentTarget.dataset.fallback = "true";
          e.currentTarget.src = "/images/default-doctor.svg";
        }
      }}
      className={`rounded-full object-cover border-med-light bg-blue-50 shrink-0 ${
        sizeClasses[size] || sizeClasses.md
      }`}
    />
  );
}
