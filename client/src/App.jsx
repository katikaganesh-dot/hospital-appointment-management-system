import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";

import HomePage from "./pages/HomePage";
import DoctorsDirectoryPage from "./pages/DoctorsDirectoryPage";
import DoctorDetailPage from "./pages/DoctorDetailPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import NotFoundPage from "./pages/NotFoundPage";
import UnauthorizedPage from "./pages/UnauthorizedPage";

import PatientDashboardPage from "./pages/patient/PatientDashboardPage";
import PatientDoctorsPage from "./pages/patient/PatientDoctorsPage";
import BookAppointmentPage from "./pages/patient/BookAppointmentPage";
import PatientAppointmentsPage from "./pages/patient/PatientAppointmentsPage";
import AppointmentReceiptPage from "./pages/patient/AppointmentReceiptPage";
import PatientProfilePage from "./pages/patient/PatientProfilePage";
import PatientRecordsAndPaymentsPage from "./pages/patient/PatientRecordsAndPaymentsPage";

import DoctorDashboardPage from "./pages/doctor/DoctorDashboardPage";
import DoctorAppointmentsPage from "./pages/doctor/DoctorAppointmentsPage";
import DoctorAppointmentDetailPage from "./pages/doctor/DoctorAppointmentDetailPage";
import DoctorAvailabilityPage from "./pages/doctor/DoctorAvailabilityPage";
import DoctorProfilePage from "./pages/doctor/DoctorProfilePage";

import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminDoctorsPage from "./pages/admin/AdminDoctorsPage";
import AdminDoctorDetailPage from "./pages/admin/AdminDoctorDetailPage";
import AdminDoctorFormPage from "./pages/admin/AdminDoctorFormPage";
import AdminPatientsPage from "./pages/admin/AdminPatientsPage";
import AdminPatientDetailPage from "./pages/admin/AdminPatientDetailPage";
import AdminAppointmentsPage from "./pages/admin/AdminAppointmentsPage";
import AdminSpecializationsPage from "./pages/admin/AdminSpecializationsPage";
import AdminPaymentsPage from "./pages/admin/AdminPaymentsPage";
import AdminReportsPage from "./pages/admin/AdminReportsPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";

function AppShell({ children }) {
  const { pathname } = useLocation();
  const isAdminWorkspace =
    pathname.startsWith("/admin") && pathname !== "/admin/login";

  return (
    <div className="min-h-screen flex flex-col">
      {!isAdminWorkspace && <Navbar />}
      <main className="flex-1">{children}</main>
      {!isAdminWorkspace && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppShell>
            <Routes>
                {/* Public Routes */}
                <Route path="/" element={<HomePage />} />
                <Route path="/doctors" element={<DoctorsDirectoryPage />} />
                <Route path="/doctors/:id" element={<DoctorDetailPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/unauthorized" element={<UnauthorizedPage />} />

                {/* Patient Routes */}
                <Route path="/patient/login" element={<LoginPage />} />
                <Route
                  path="/patient"
                  element={<Navigate to="/patient/dashboard" replace />}
                />
                <Route
                  path="/patient/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={["patient"]}>
                      <PatientDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/patient/doctors"
                  element={
                    <ProtectedRoute allowedRoles={["patient"]}>
                      <PatientDoctorsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/patient/book/:doctorId"
                  element={
                    <ProtectedRoute allowedRoles={["patient"]}>
                      <BookAppointmentPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/patient/appointments"
                  element={
                    <ProtectedRoute allowedRoles={["patient"]}>
                      <PatientAppointmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/patient/appointments/:id/receipt"
                  element={
                    <ProtectedRoute allowedRoles={["patient"]}>
                      <AppointmentReceiptPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/patient/profile"
                  element={
                    <ProtectedRoute allowedRoles={["patient"]}>
                      <PatientProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/patient/records"
                  element={
                    <ProtectedRoute allowedRoles={["patient"]}>
                      <PatientRecordsAndPaymentsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Doctor Routes */}
                <Route
                  path="/doctor/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={["doctor"]}>
                      <DoctorDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/doctor/appointments"
                  element={
                    <ProtectedRoute allowedRoles={["doctor"]}>
                      <DoctorAppointmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/doctor/appointments/:id"
                  element={
                    <ProtectedRoute allowedRoles={["doctor"]}>
                      <DoctorAppointmentDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/doctor/availability"
                  element={
                    <ProtectedRoute allowedRoles={["doctor"]}>
                      <DoctorAvailabilityPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/doctor/profile"
                  element={
                    <ProtectedRoute allowedRoles={["doctor"]}>
                      <DoctorProfilePage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin Routes */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route
                  path="/admin"
                  element={<Navigate to="/admin/dashboard" replace />}
                />
                <Route
                  path="/admin/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/doctors"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminDoctorsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/doctors/add"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminDoctorFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/doctors/:id"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminDoctorDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/doctors/:id/edit"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminDoctorFormPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/patients"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminPatientsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/patients/:id"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminPatientDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/appointments"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminAppointmentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/specializations"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminSpecializationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/departments"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminSpecializationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/payments"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminPaymentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/reports"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <ProtectedRoute allowedRoles={["admin"]}>
                      <AdminUsersPage />
                    </ProtectedRoute>
                  }
                />

                {/* Catch-all 404 */}
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
          </AppShell>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
