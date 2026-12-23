import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';

// Auth & Theme
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ThemeBackdrop from './components/ThemeBackdrop';
import ErrorBoundary from './components/ErrorBoundary';

// Public Pages
import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import NotFoundPage from './pages/NotFoundPage';

// App Layout & Views
import AppLayout from './components/AppLayout';
import DashboardView from './pages/DashboardView';
import CircularExplorerView from './pages/CircularExplorerView';
import CircularDetailView from './pages/CircularDetailView';
import AskRBIView from './pages/AskRBIView';
import DeadlinesView from './pages/DeadlinesView';
import ComparisonView from './pages/ComparisonView';
import AlertsView from './pages/AlertsView';
import MonitoringView from './pages/MonitoringView';
import SettingsView from './pages/SettingsView';

/** Redirects unauthenticated users to /login, preserving the intended destination. */
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    // Show nothing while session is being verified — avoids flash of redirect
    return (
      <div className="min-h-screen bg-transparent relative z-10 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#C8BDF5]/30 border-t-[#C8BDF5] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}

/** Restricts admin-only routes (such as System Monitoring) from regular users. */
function AdminRoute({ children }) {
  const { isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#C8BDF5]/30 border-t-[#C8BDF5] rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/app/settings" replace />;
  }

  return children;
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ThemeProvider>
          <ThemeBackdrop />
          <AuthProvider>
            <Routes>
          {/* Public Marketing & Information Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />

          {/* Auth Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />

          {/* Protected Enterprise Application Routes */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardView />} />
            <Route path="circulars" element={<CircularExplorerView />} />
            <Route path="circulars/:id" element={<CircularDetailView />} />
            <Route path="summaries" element={<Navigate to="/app/circulars" replace />} />
            <Route path="ask-rbi" element={<AskRBIView />} />
            <Route path="deadlines" element={<DeadlinesView />} />
            <Route path="comparison" element={<ComparisonView />} />
            <Route path="alerts" element={<AlertsView />} />
            <Route
              path="monitoring"
              element={
                <AdminRoute>
                  <MonitoringView />
                </AdminRoute>
              }
            />
            <Route path="settings" element={<SettingsView />} />
          </Route>

            {/* Fallback 404 */}
            <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
