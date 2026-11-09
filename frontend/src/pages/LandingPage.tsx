import React from 'react';
import { AntigravityBackground } from '../components/3d/AntigravityBackground';
import { useAuth } from '../context/AuthContext';
import {
  Camera, MapPin, Building2, Video, PhoneCall, ShieldCheck,
  TrendingUp, CheckCircle, ArrowRight, Sparkles, AlertTriangle,
  Compass, Calendar, Layers, Activity
} from 'lucide-react';

interface LandingPageProps {
  setCurrentTab: (tab: string) => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ setCurrentTab }) => {
  const { isAuthenticated, user } = useAuth();

  const handleStartReport = () => {
    if (!isAuthenticated) {
      setCurrentTab('auth-login');
    } else {
      setCurrentTab('citizen-submit');
    }
  };

  return (
    <div className="relative overflow-hidden">
      {/* 3D Antigravity Interactive Hero Section */}
      <section className="relative min-h-[90vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-16">
        <AntigravityBackground density={85} />

        <div className="relative z-10 max-w-5xl mx-auto text-center space-y-6">
          {/* Futuristic Platform Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/90 border border-cyan-500/40 backdrop-blur-xl shadow-glow-cyan">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span className="text-xs font-bold uppercase tracking-widest text-cyan-300">
              Next-Gen Municipal Governance Operating System
            </span>
          </div>

          {/* Hero Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-white leading-none">
            Unified Smart City &{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 bg-clip-text text-transparent">
              Citizen Governance
            </span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-3xl mx-auto text-sm sm:text-base lg:text-lg text-slate-300 font-medium leading-relaxed">
            Connecting Citizens, Elected Nagar Sevaks, Municipal Officers, Technical Engineers, and Contractors into one verifiable, GPS-telemetry-powered civic operating system.
          </p>

          {/* CTA Buttons */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={handleStartReport}
              className="px-8 py-4 rounded-2xl font-black text-sm text-slate-950 bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 shadow-glow-cyan flex items-center gap-2.5 transition-all transform hover:scale-105"
            >
              <Camera className="w-5 h-5 text-slate-950" />
              Report Issue (Camera + GPS)
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => setCurrentTab('reels')}
              className="px-7 py-4 rounded-2xl font-bold text-sm text-slate-200 bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/30 backdrop-blur-xl shadow-xl flex items-center gap-2 transition-all hover:border-cyan-400"
            >
              <Video className="w-5 h-5 text-cyan-400" />
              Watch Development Reels
            </button>

            <button
              onClick={() => setCurrentTab('emergency')}
              className="px-7 py-4 rounded-2xl font-bold text-sm text-rose-300 bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/40 backdrop-blur-xl shadow-lg flex items-center gap-2 transition-all"
            >
              <PhoneCall className="w-5 h-5 text-rose-400 animate-pulse" />
              Emergency 24x7
            </button>
          </div>

          {/* Live Telemetry Ticker */}
          <div className="pt-10 grid grid-cols-2 md:grid-cols-4 gap-3 max-w-4xl mx-auto">
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur-md">
              <div className="text-2xl font-black text-white">92.4<span className="text-xs text-cyan-400 font-normal">/100</span></div>
              <div className="text-[11px] text-slate-400 mt-0.5">Average Ward Health</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur-md">
              <div className="text-2xl font-black text-emerald-400">96.2%</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Resolution SLA Adherence</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur-md">
              <div className="text-2xl font-black text-cyan-400">100%</div>
              <div className="text-[11px] text-slate-400 mt-0.5">GPS & Evidence Checksum</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 backdrop-blur-md">
              <div className="text-2xl font-black text-amber-400">24x7</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Multi-Role Coordination</div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Pillar Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-black text-white">
            Core Civic Operating Capabilities
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-2">
            Structured for zero data leakage, strict scope filtering, and instant field resolution.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Camera & Geolocation */}
          <div
            onClick={handleStartReport}
            className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 hover:border-cyan-500/50 shadow-xl transition-all cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Camera className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
              Live Camera & GPS Evidence
            </h3>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Capture native camera photos and videos with real hardware telemetry. Automatic verification heuristics prevent duplicate or spoofed evidence.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-bold text-cyan-400">
              Report Civic Issue <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Card 2: Development Reels */}
          <div
            onClick={() => setCurrentTab('reels')}
            className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 hover:border-cyan-500/50 shadow-xl transition-all cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Video className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
              Development Reels
            </h3>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Transparent vertical video updates showing real ground progress from Nagar Sevaks, road engineering teams, and community park renovations.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-bold text-blue-400">
              Explore Reel Feed <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Card 3: Multi-Role Governance */}
          <div
            onClick={() => setCurrentTab('projects')}
            className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 hover:border-cyan-500/50 shadow-xl transition-all cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white group-hover:text-cyan-300 transition-colors">
              Infrastructure Tracking
            </h3>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Track multi-crore public projects with budget transparency, milestone progress bars, assigned contractor reports, and engineering sign-offs.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-bold text-emerald-400">
              View Public Projects <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </section>

      {/* Quick Services Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-cyan-950/30 to-slate-900 border border-cyan-500/20 shadow-2xl flex flex-wrap items-center justify-between gap-6">
          <div>
            <h3 className="text-xl font-bold text-white">Transparent Municipal Public Services</h3>
            <p className="text-xs text-slate-400 mt-1">
              Direct access to cleaning schedules, transparent directory, emergency helplines, and ward statistics.
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={() => setCurrentTab('cleaning')}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
            >
              <Calendar className="w-4 h-4 text-cyan-400" /> Cleaning Schedules
            </button>
            <button
              onClick={() => setCurrentTab('directory')}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5"
            >
              <Compass className="w-4 h-4 text-emerald-400" /> Municipal Directory
            </button>
            <button
              onClick={() => setCurrentTab('emergency')}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white flex items-center gap-1.5 shadow-lg"
            >
              <PhoneCall className="w-4 h-4" /> Emergency Contacts
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
