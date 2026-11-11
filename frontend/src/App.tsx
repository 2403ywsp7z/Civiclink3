import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { AppShell } from './components/layout/AppShell';
import { PublicLayout } from './components/layout/PublicLayout';
import { AdaptiveLayout, HomeRoute, NotFoundPage, PublicOnly } from './routes/guards';
import { RequireAuth, RequireRole } from './routes/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { ProfilePage } from './pages/ProfilePage';
import { CitizenDashboard } from './pages/citizen/CitizenDashboard';
import { NagarSevakDashboard } from './pages/nagarsevak/NagarSevakDashboard';
import { OfficerDashboard } from './pages/officer/OfficerDashboard';
import { EngineerDashboard } from './pages/engineer/EngineerDashboard';
import { ContractorDashboard } from './pages/contractor/ContractorDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { PublicProjectsPage } from './pages/PublicProjectsPage';
import { DevelopmentReelViewer } from './components/reels/DevelopmentReelViewer';
import { PublicAnnouncementsPage } from './pages/PublicAnnouncementsPage';
import { PublicEmergencyPage } from './pages/PublicEmergencyPage';
import { PublicDirectoryPage } from './pages/PublicDirectoryPage';
import { CleaningSchedulePage } from './pages/CleaningSchedulePage';

const ReelsPage: React.FC = () => (
  <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
    <DevelopmentReelViewer />
  </div>
);

const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<HomeRoute landing={<LandingPage />} />} />

    {/* Sign-in pages (signed-in users are redirected to their dashboard) */}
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
        <Route element={<RequireRole roles={['CONTRACTOR']} />}>
          <Route path="/contractor" element={<ContractorDashboard />} />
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
