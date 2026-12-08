import axios from "axios";

const rawBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api";
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");

// Origin for backend-served assets like /uploads/doctors/...
export const SERVER_ORIGIN = API_BASE_URL.startsWith("http")
  ? API_BASE_URL.replace(/\/api$/, "")
  : "";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("medicare_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractErrorMessage(err, fallback = "Something went wrong.") {
  return (
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export function resolveDoctorPhotoUrl(photoPath) {
  if (!photoPath) return "/images/default-doctor.svg";
  if (photoPath.startsWith("http://") || photoPath.startsWith("https://")) {
    return photoPath;
  }
  if (photoPath.startsWith("/uploads/")) {
    return `${SERVER_ORIGIN}${photoPath}`;
  }
  if (photoPath.startsWith("/images/")) {
    return photoPath;
  }
  return "/images/default-doctor.svg";
}

export default apiClient;
