import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AntigravityBackground } from '../components/3d/LazyBackground';
import {
  Camera, MapPin, Building2, Video, PhoneCall, ShieldCheck,
  TrendingUp, CheckCircle, ArrowRight, Sparkles, AlertTriangle,
  Compass, Calendar, Layers, Activity, Construction, Droplets, Recycle, Lightbulb, Waves
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const setCurrentTab = (tab: 'reels' | 'emergency' | 'projects' | 'cleaning' | 'directory') => navigate(`/${tab}`);
  const serviceCategories = [
    { category: 'ROADS_POTHOLES', title: 'Roads & potholes', icon: Construction, color: 'text-primary bg-primary/15' },
    { category: 'WATER_LEAKAGE', title: 'Water supply', icon: Droplets, color: 'text-info bg-info/15' },
    { category: 'GARBAGE_WASTE', title: 'Garbage & waste', icon: Recycle, color: 'text-success bg-success/15' },
    { category: 'STREETLIGHTS', title: 'Streetlights', icon: Lightbulb, color: 'text-warning bg-warning/15' },
    { category: 'DRAINAGE', title: 'Drainage & sanitation', icon: Waves, color: 'text-info bg-info/15' },
    { category: 'PUBLIC_PROPERTY', title: 'Public infrastructure', icon: Building2, color: 'text-success bg-success/15' },
  ];

  const handleStartReport = () => {
    navigate('/services/ROADS_POTHOLES');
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
            <span className="text-xs font-bold uppercase tracking-widest text-primary">Civic services for your neighbourhood</span>
          </div>

          {/* Hero Headline */}
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-fg leading-none">
            Your City. Your Voice.{' '}
            <span className="text-primary ">
              Your CivicLink.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-3xl mx-auto text-sm sm:text-base lg:text-lg text-fg-secondary font-medium leading-relaxed">
            Find city services, report local issues, and follow municipal work across your ward.
          </p>

          {/* CTA Buttons */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={handleStartReport}
              className="px-8 py-4 rounded-2xl font-black text-sm text-primary-fg bg-gradient-to-r from-primary via-info to-success hover:from-primary hover:to-success shadow-glow-cyan flex items-center gap-2.5 transition-all transform hover:scale-105"
            >
              <Camera className="w-5 h-5 text-fg" />
              Report an Issue
              <ArrowRight className="w-4 h-4" />
            </button>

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
              Public services and civic information available through CivicLink.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: Camera & Geolocation */}
          <div
            onClick={handleStartReport}
            className="p-6 rounded-3xl bg-card/80 border border-line hover:border-primary/50 shadow-xl transition-all cursor-pointer group"
          >
            <div className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Camera className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-fg group-hover:text-primary transition-colors">
              Live Camera & GPS Evidence
            </h3>
            <p className="text-xs text-fg-muted mt-2 leading-relaxed">
              Add a description, attach evidence, and share the issue location when complaint reporting is available.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-bold text-primary">
              Report Civic Issue <ArrowRight className="w-3.5 h-3.5" />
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
              Browse published municipal project information and progress updates.
            </p>
            <div className="mt-4 flex items-center gap-1 text-xs font-bold text-success">
              View Public Projects <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 scroll-mt-24">
        <div className="mb-6 text-center">
          <h2 className="text-2xl sm:text-3xl font-black text-fg">Choose a Civic Service</h2>
          <p className="mt-2 text-sm text-fg-muted">Each service opens its own information and complaint category.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {serviceCategories.map(({ category, title, icon: Icon, color }) => (
            <button key={category} type="button" onClick={() => navigate(`/services/${category}`)} className="flex items-center gap-4 rounded-2xl border border-line bg-card/80 p-5 text-left shadow-lg transition hover:-translate-y-0.5 hover:border-primary/50">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}><Icon className="h-5 w-5" /></span>
              <span className="font-bold text-fg">{title}</span>
              <ArrowRight className="ml-auto h-4 w-4 text-primary" />
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => navigate('/emergency')} className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-bold text-danger"><PhoneCall className="mr-2 inline h-4 w-4" />Emergency assistance</button>
          <button type="button" onClick={() => navigate('/track')} className="rounded-xl border border-primary/30 bg-card px-4 py-2.5 text-sm font-bold text-primary"><Activity className="mr-2 inline h-4 w-4" />Track complaints</button>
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
            <button
              onClick={() => navigate('/aaple-sarkar')}
              className="px-4 py-2.5 rounded-xl bg-card-muted hover:bg-line text-xs font-bold text-fg flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4 text-primary" /> Aaple Sarkar
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
