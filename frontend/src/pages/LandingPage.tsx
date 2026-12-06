import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AntigravityBackground } from '../components/3d/LazyBackground';
import { useAuth } from '../context/AuthContext';
import {
  Camera, MapPin, Building2, Video, PhoneCall, ShieldCheck,
  TrendingUp, CheckCircle, ArrowRight, Sparkles, AlertTriangle,
  Compass, Calendar, Layers, Activity
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const setCurrentTab = (tab: 'reels' | 'emergency' | 'projects' | 'cleaning' | 'directory') => navigate(`/${tab}`);

  const handleStartReport = () => {
    if (isAuthenticated) navigate('/citizen/report');
  };

  return (
    <div className="relative overflow-hidden">
      {/* 3D Antigravity Interactive Hero Section */}
      <section className="relative min-h-[90vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-16">
        <AntigravityBackground />

        <div className="relative z-10 max-w-5xl mx-auto text-center space-y-6">
          {/* Futuristic Platform Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-card/90 border border-primary/40 backdrop-blur-xl shadow-glow-cyan">
            <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
            <span className="text-xs font-bold uppercase tracking-widest text-primary">
              Next-Gen Municipal Governance Operating System
            </span>
          </div>

          {/* Hero Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-fg leading-none">
            Unified Smart City &{' '}
            <span className="text-primary ">
              Citizen Governance
            </span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-3xl mx-auto text-sm sm:text-base lg:text-lg text-fg-secondary font-medium leading-relaxed">
            Connecting Citizens, Elected Nagar Sevaks, Government Officers, and Technical Engineers into one verifiable, GPS-telemetry-powered civic operating system.
          </p>

          {/* CTA Buttons */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
            {isAuthenticated ? (
              <button
                onClick={handleStartReport}
                className="px-8 py-4 rounded-2xl font-black text-sm text-primary-fg bg-gradient-to-r from-primary via-info to-success hover:from-primary hover:to-success shadow-glow-cyan flex items-center gap-2.5 transition-all transform hover:scale-105"
              >
                <Camera className="w-5 h-5 text-fg" />
                Report Issue (Camera + GPS)
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <p className="px-6 py-4 rounded-2xl text-sm font-semibold text-fg-secondary bg-card/90 border border-line">
                Online issue reporting is temporarily unavailable.
              </p>
            )}

            <button
              onClick={() => setCurrentTab('reels')}
              className="px-7 py-4 rounded-2xl font-bold text-sm text-fg bg-card/90 hover:bg-card-muted border border-primary/30 backdrop-blur-xl shadow-xl flex items-center gap-2 transition-all hover:border-primary"
            >
              <Video className="w-5 h-5 text-primary" />
              Watch Development Reels
            </button>

            <button
              onClick={() => setCurrentTab('emergency')}
              className="px-7 py-4 rounded-2xl font-bold text-sm text-danger bg-danger/15 hover:bg-danger/15 border border-danger/40 backdrop-blur-xl shadow-lg flex items-center gap-2 transition-all"
            >
              <PhoneCall className="w-5 h-5 text-danger animate-pulse" />
              Emergency Contacts
            </button>
          </div>
        </div>
      </section>

      {/* Feature Pillar Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-black text-fg">
            Core Civic Operating Capabilities
          </h2>
          <p className="text-xs sm:text-sm text-fg-muted mt-2">
            Structured for zero data leakage, strict scope filtering, and instant field resolution.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Camera & Geolocation */}
          <div
            onClick={isAuthenticated ? handleStartReport : undefined}
            className={`p-6 rounded-3xl bg-card/80 border border-line shadow-xl transition-all group ${isAuthenticated ? 'hover:border-primary/50 cursor-pointer' : ''}`}
          >
            <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Camera className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-fg group-hover:text-primary transition-colors">
              Live Camera & GPS Evidence
            </h3>
            <p className="text-xs text-fg-muted mt-2 leading-relaxed">
              Capture native camera photos and videos with real hardware telemetry. Automatic verification heuristics prevent duplicate or spoofed evidence.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-bold text-primary">
              {isAuthenticated ? 'Report Civic Issue' : 'Reporting temporarily unavailable'}
              {isAuthenticated && <ArrowRight className="w-3.5 h-3.5" />}
            </div>
          </div>

          {/* Card 2: Development Reels */}
          <div
            onClick={() => setCurrentTab('reels')}
            className="p-6 rounded-3xl bg-card/80 border border-line hover:border-primary/50 shadow-xl transition-all cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-info/15 text-info flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Video className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-fg group-hover:text-primary transition-colors">
              Development Reels
            </h3>
            <p className="text-xs text-fg-muted mt-2 leading-relaxed">
              Transparent vertical video updates showing real ground progress from Nagar Sevaks, road engineering teams, and community park renovations.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-bold text-info">
              Explore Reel Feed <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Card 3: Multi-Role Governance */}
          <div
            onClick={() => setCurrentTab('projects')}
            className="p-6 rounded-3xl bg-card/80 border border-line hover:border-primary/50 shadow-xl transition-all cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-success/15 text-success flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-fg group-hover:text-primary transition-colors">
              Infrastructure Tracking
            </h3>
            <p className="text-xs text-fg-muted mt-2 leading-relaxed">
              Track multi-crore public projects with budget transparency, milestone progress bars, assigned contractor reports, and engineering sign-offs.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-bold text-success">
              View Public Projects <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </section>

      {/* Quick Services Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="p-8 rounded-3xl bg-gradient-to-r from-card via-primary/15 to-card border border-primary/20 shadow-2xl flex flex-wrap items-center justify-between gap-6">
          <div>
            <h3 className="text-xl font-bold text-fg">Transparent Municipal Public Services</h3>
            <p className="text-xs text-fg-muted mt-1">
              Direct access to cleaning schedules, transparent directory, emergency helplines, and ward statistics.
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => setCurrentTab('cleaning')}
              className="px-4 py-2.5 rounded-xl bg-card-muted hover:bg-line text-xs font-bold text-fg flex items-center gap-1.5"
            >
              <Calendar className="w-4 h-4 text-primary" /> Cleaning Schedules
            </button>
            <button
              onClick={() => setCurrentTab('directory')}
              className="px-4 py-2.5 rounded-xl bg-card-muted hover:bg-line text-xs font-bold text-fg flex items-center gap-1.5"
            >
              <Compass className="w-4 h-4 text-success" /> Municipal Directory
            </button>
            <button
              onClick={() => setCurrentTab('emergency')}
              className="px-4 py-2.5 rounded-xl bg-danger hover:bg-danger/90 text-xs font-bold text-primary-fg flex items-center gap-1.5 shadow-lg"
            >
              <PhoneCall className="w-4 h-4" /> Emergency Contacts
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
