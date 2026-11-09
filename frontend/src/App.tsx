import React, { useState } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { Navbar } from './components/common/Navbar';
// import { DemoBanner } from './components/common/DemoBanner'; // Demo banner removed
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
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
import { Layers, ShieldCheck, Heart, Github } from 'lucide-react';

const AppContent: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const [currentTab, setCurrentTab] = useState<string>('landing');

  const renderActiveView = () => {
    switch (currentTab) {
      case 'landing':
        return <LandingPage setCurrentTab={setCurrentTab} />;
      case 'auth-login':
        return <AuthPage initialMode="login" setCurrentTab={setCurrentTab} />;
      case 'auth-register':
        return <AuthPage initialMode="register" setCurrentTab={setCurrentTab} />;
      
      // Role Dashboards
      case 'citizen-dashboard':
        return <CitizenDashboard />;
      case 'nagarsevak-dashboard':
        return <NagarSevakDashboard />;
      case 'officer-dashboard':
        return <OfficerDashboard />;
      case 'engineer-dashboard':
        return <EngineerDashboard />;
      case 'contractor-dashboard':
        return <ContractorDashboard />;
      case 'admin-dashboard':
        return <AdminDashboard />;

      // Public Feature Modules
      case 'projects':
        return <PublicProjectsPage />;
      case 'reels':
        return (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <DevelopmentReelViewer />
          </div>
        );
      case 'announcements':
        return <PublicAnnouncementsPage />;
      case 'emergency':
        return <PublicEmergencyPage />;
      case 'directory':
        return <PublicDirectoryPage />;
      case 'cleaning':
        return <CleaningSchedulePage />;

      default:
        return <LandingPage setCurrentTab={setCurrentTab} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#090d16] text-slate-100 font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* Demo Persona Switcher Banner removed */}
      <DemoBanner />

      {/* Main Navbar */}
      <Navbar currentTab={currentTab} setCurrentTab={setCurrentTab} />

      {/* Main Page Body */}
      <main className="flex-1">
        {renderActiveView()}
      </main>

      {/* Futuristic CivicLink Footer */}
      <footer className="bg-slate-950 border-t border-slate-800/80 text-xs text-slate-400 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-cyan-600 flex items-center justify-center text-slate-950 font-black">
                <Layers className="w-4 h-4 text-white" />
              </div>
              <span className="font-extrabold text-base text-white tracking-tight">CIVICLINK</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Unified Municipal Governance Platform bridging citizens and urban administrative departments through cryptographic evidence integrity and real-time GPS dispatch.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px] mb-3">
              Citizen Modules
            </h4>
            <ul className="space-y-2 text-slate-400 text-[11px]">
              <li><button onClick={() => setCurrentTab('landing')} className="hover:text-cyan-400">Grievance Portal</button></li>
              <li><button onClick={() => setCurrentTab('reels')} className="hover:text-cyan-400">Development Reels</button></li>
              <li><button onClick={() => setCurrentTab('projects')} className="hover:text-cyan-400">Capital Works Explorer</button></li>
              <li><button onClick={() => setCurrentTab('cleaning')} className="hover:text-cyan-400">Sanitation Schedule</button></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px] mb-3">
              Municipal Leadership
            </h4>
            <ul className="space-y-2 text-slate-400 text-[11px]">
              <li><button onClick={() => setCurrentTab('directory')} className="hover:text-cyan-400">Nagar Sevak Directory</button></li>
              <li><button onClick={() => setCurrentTab('emergency')} className="hover:text-cyan-400">24x7 Emergency Helplines</button></li>
              <li><button onClick={() => setCurrentTab('announcements')} className="hover:text-cyan-400">Public Gazette & Alerts</button></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-white uppercase tracking-wider text-[11px] mb-3">
              System Architecture
            </h4>
            <div className="space-y-1.5 text-[11px] text-slate-400">
              <div>• FastAPI + Async PostgreSQL / SQLite</div>
              <div>• React 18 + TypeScript + Vite + Tailwind</div>
              <div>• Three.js 3D Antigravity Civic Grid</div>
              <div>• Strict Scope-Based RBAC Filtering</div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 mt-8 border-t border-slate-900 flex flex-wrap items-center justify-between gap-4 text-[11px] text-slate-500">
          <div>
            © 2026 CivicLink Smart Municipal Operating System. Government & Citizen Open Architecture.
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>End-to-End Cryptographic Evidence Verification</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <AppContent />
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
