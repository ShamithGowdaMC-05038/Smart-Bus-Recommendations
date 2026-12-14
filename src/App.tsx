import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import type { UserRole } from './types/transit';

// Public Pages
import { LandingPage } from './pages/public/LandingPage';
import { AuthPage } from './pages/public/AuthPage';

// Passenger Pages
import { PassengerDashboard } from './pages/passenger/PassengerDashboard';
import { SearchBusesPage } from './pages/passenger/SearchBusesPage';
import { RouteDetailsPage } from './pages/passenger/RouteDetailsPage';
import { LiveTrackingPage } from './pages/passenger/LiveTrackingPage';
import { CrowdMonitoringPage } from './pages/passenger/CrowdMonitoringPage';
import { RecommendationsPage } from './pages/passenger/RecommendationsPage';
import { SubmitReportPage } from './pages/passenger/SubmitReportPage';
import { NotificationsPage } from './pages/passenger/NotificationsPage';
import { UserProfilePage } from './pages/passenger/UserProfilePage';

// Driver Page
import { DriverDashboard } from './pages/driver/DriverDashboard';

// Admin Pages
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { BusManagementPage } from './pages/admin/BusManagementPage';
import { RouteManagementPage } from './pages/admin/RouteManagementPage';
import { StopManagementPage } from './pages/admin/StopManagementPage';
import { ReportManagementPage } from './pages/admin/ReportManagementPage';
import { DemandAnalyticsPage } from './pages/admin/DemandAnalyticsPage';
import { UserManagementPage } from './pages/admin/UserManagementPage';

function RequireRole({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'admin'
        ? '/admin/dashboard'
        : user.role === 'driver'
        ? '/driver/dashboard'
        : '/passenger/dashboard';
    return <Navigate to={fallback} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <HashRouter>
          <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<AuthPage defaultMode="login" />} />
          <Route path="/register" element={<AuthPage defaultMode="register" />} />

          {/* Passenger Application */}
          <Route
            path="/passenger/dashboard"
            element={
              <RequireRole allowedRoles={['passenger', 'admin']}>
                <PassengerDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/passenger/search"
            element={
              <RequireRole allowedRoles={['passenger', 'driver', 'admin']}>
                <SearchBusesPage />
              </RequireRole>
            }
          />
          <Route
            path="/passenger/routes/:id"
            element={
              <RequireRole allowedRoles={['passenger', 'driver', 'admin']}>
                <RouteDetailsPage />
              </RequireRole>
            }
          />
          <Route
            path="/passenger/live-tracking"
            element={
              <RequireRole allowedRoles={['passenger', 'driver', 'admin']}>
                <LiveTrackingPage />
              </RequireRole>
            }
          />
          <Route
            path="/passenger/crowd"
            element={
              <RequireRole allowedRoles={['passenger', 'driver', 'admin']}>
                <CrowdMonitoringPage />
              </RequireRole>
            }
          />
          <Route
            path="/passenger/recommendations"
            element={
              <RequireRole allowedRoles={['passenger', 'admin']}>
                <RecommendationsPage />
              </RequireRole>
            }
          />
          <Route
            path="/passenger/report"
            element={
              <RequireRole allowedRoles={['passenger', 'driver', 'admin']}>
                <SubmitReportPage />
              </RequireRole>
            }
          />
          <Route
            path="/passenger/notifications"
            element={
              <RequireRole allowedRoles={['passenger', 'driver', 'admin']}>
                <NotificationsPage />
              </RequireRole>
            }
          />
          <Route
            path="/passenger/profile"
            element={
              <RequireRole allowedRoles={['passenger', 'driver', 'admin']}>
                <UserProfilePage />
              </RequireRole>
            }
          />

          {/* Driver / Operator Console */}
          <Route
            path="/driver/dashboard"
            element={
              <RequireRole allowedRoles={['driver', 'admin']}>
                <DriverDashboard />
              </RequireRole>
            }
          />

          {/* Administrator Control Plane */}
          <Route
            path="/admin/dashboard"
            element={
              <RequireRole allowedRoles={['admin']}>
                <AdminDashboard />
              </RequireRole>
            }
          />
          <Route
            path="/admin/buses"
            element={
              <RequireRole allowedRoles={['admin']}>
                <BusManagementPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/routes"
            element={
              <RequireRole allowedRoles={['admin']}>
                <RouteManagementPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/stops"
            element={
              <RequireRole allowedRoles={['admin']}>
                <StopManagementPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <RequireRole allowedRoles={['admin']}>
                <ReportManagementPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/crowd"
            element={
              <RequireRole allowedRoles={['admin']}>
                <CrowdMonitoringPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <RequireRole allowedRoles={['admin']}>
                <DemandAnalyticsPage />
              </RequireRole>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RequireRole allowedRoles={['admin']}>
                <UserManagementPage />
              </RequireRole>
            }
          />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
