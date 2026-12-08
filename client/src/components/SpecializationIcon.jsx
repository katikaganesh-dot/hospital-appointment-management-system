import {
  HeartPulse,
  Activity,
  Bone,
  Smile,
  Sun,
  Stethoscope,
  Eye,
  Wind,
} from "lucide-react";

const ICON_MAP = {
  "bi-heart-pulse": HeartPulse,
  "bi-activity": Activity,
  "bi-bandaid": Bone,
  "bi-emoji-smile": Smile,
  "bi-sun": Sun,
  "bi-eye": Eye,
  "bi-lungs": Wind,
  "bi-clipboard2-pulse": Stethoscope,
};

export default function SpecializationIcon({ iconClass, className = "h-6 w-6" }) {
  const IconComp = ICON_MAP[iconClass] || Stethoscope;
  return <IconComp className={className} />;
}
