import React, { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { AppShell } from './components/layout/AppShell';
import { AdaptiveLayout, HomeRoute, NotFoundPage, PublicOnly } from './routes/guards';
import { PublicLayout } from './components/layout/PublicLayout';
import { RequireAuth, RequireRole } from './routes/ProtectedRoute';
const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const CitizenDashboard = lazy(() => import('./pages/citizen/CitizenDashboard').then((m) => ({ default: m.CitizenDashboard })));
const NagarSevakDashboard = lazy(() => import('./pages/nagarsevak/NagarSevakDashboard').then((m) => ({ default: m.NagarSevakDashboard })));
const OfficerDashboard = lazy(() => import('./pages/officer/OfficerDashboard').then((m) => ({ default: m.OfficerDashboard })));
const EngineerDashboard = lazy(() => import('./pages/engineer/EngineerDashboard').then((m) => ({ default: m.EngineerDashboard })));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const PublicProjectsPage = lazy(() => import('./pages/PublicProjectsPage').then((m) => ({ default: m.PublicProjectsPage })));
const DevelopmentReelViewer = lazy(() => import('./components/reels/DevelopmentReelViewer').then((m) => ({ default: m.DevelopmentReelViewer })));
const PublicAnnouncementsPage = lazy(() => import('./pages/PublicAnnouncementsPage').then((m) => ({ default: m.PublicAnnouncementsPage })));
const PublicEmergencyPage = lazy(() => import('./pages/PublicEmergencyPage').then((m) => ({ default: m.PublicEmergencyPage })));
const PublicDirectoryPage = lazy(() => import('./pages/PublicDirectoryPage').then((m) => ({ default: m.PublicDirectoryPage })));
const CleaningSchedulePage = lazy(() => import('./pages/CleaningSchedulePage').then((m) => ({ default: m.CleaningSchedulePage })));
const ServiceEntryPage = lazy(() => import('./pages/ServiceEntryPage').then((m) => ({ default: m.ServiceEntryPage })));
const ComplaintTrackingPage = lazy(() => import('./pages/ComplaintTrackingPage').then((m) => ({ default: m.ComplaintTrackingPage })));
const WardInformationPage = lazy(() => import('./pages/WardInformationPage').then((m) => ({ default: m.WardInformationPage })));
const ComplaintPreviewPage = lazy(() => import('./pages/ComplaintPreviewPage').then((m) => ({ default: m.ComplaintPreviewPage })));
const AapleSarkarPage = lazy(() => import('./pages/AapleSarkarPage').then((m) => ({ default: m.AapleSarkarPage })));

const ReelsPage: React.FC = () => (
  <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <DevelopmentReelViewer />
  </div>
);

const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<HomeRoute landing={<LandingPage />} />} />

    {/* Signed-in users go to their dashboard; visitors can sign in or register. */}
    <Route element={<PublicOnly />}>
      <Route element={<PublicLayout />}>
        <Route path="/login" element={<AuthPage key="login" initialMode="login" />} />
        <Route path="/register" element={<AuthPage key="register" initialMode="register" />} />
      </Route>
    </Route>

    {/* Public pages: app shell when signed in, public layout otherwise */}
    <Route element={<AdaptiveLayout />}>
      <Route path="/projects" element={<PublicProjectsPage />} />
      <Route path="/reels" element={<ReelsPage />} />
      <Route path="/announcements" element={<PublicAnnouncementsPage />} />
      <Route path="/emergency" element={<PublicEmergencyPage />} />
      <Route path="/directory" element={<PublicDirectoryPage />} />
      <Route path="/cleaning" element={<CleaningSchedulePage />} />
      <Route path="/services/:category" element={<ServiceEntryPage />} />
      <Route path="/track" element={<ComplaintTrackingPage />} />
      <Route path="/wards" element={<WardInformationPage />} />
      <Route path="/preview/complaints" element={<ComplaintPreviewPage />} />
      <Route path="/aaple-sarkar" element={<AapleSarkarPage />} />
    </Route>

    {/* Signed-in pages */}
    <Route element={<RequireAuth />}>
      <Route element={<AppShell />}>
        <Route path="/profile" element={<ProfilePage />} />
        <Route element={<RequireRole roles={['CITIZEN']} />}>
          <Route path="/citizen/:section?" element={<CitizenDashboard />} />
        </Route>
        <Route element={<RequireRole roles={['NAGAR_SEVAK']} />}>
          <Route path="/nagarsevak/:section?" element={<NagarSevakDashboard />} />
        </Route>
        <Route element={<RequireRole roles={['OFFICER']} />}>
          <Route path="/officer" element={<OfficerDashboard />} />
        </Route>
        <Route element={<RequireRole roles={['ENGINEER']} />}>
          <Route path="/engineer/:section?" element={<EngineerDashboard />} />
        </Route>
        <Route element={<RequireRole roles={['ADMIN']} />}>
          <Route path="/admin/:section?" element={<AdminDashboard />} />
        </Route>
      </Route>
    </Route>

    <Route element={<AdaptiveLayout />}>
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
);

export const App: React.FC = () => (
  <BrowserRouter>
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <AppRoutes />
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  </BrowserRouter>
);

export default App;
