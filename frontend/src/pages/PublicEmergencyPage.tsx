import React from 'react';
import { PhoneCall, ShieldAlert } from 'lucide-react';

export const PublicEmergencyPage: React.FC = () => (
  <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
    <header className="p-8 rounded-3xl bg-gradient-to-r from-danger via-card to-danger border border-danger/40 shadow-2xl">
      <div className="flex items-center gap-2 text-xs font-bold text-danger uppercase tracking-widest mb-1">
        <ShieldAlert className="w-4 h-4" /> Emergency contacts
      </div>
      <h1 className="text-3xl sm:text-4xl font-black text-fg">Emergency help</h1>
      <p className="text-sm text-fg-secondary mt-2 max-w-2xl">
        For immediate help anywhere in India, call the national emergency response number.
      </p>
    </header>

    <section className="p-6 rounded-3xl bg-danger/10 border border-danger/40 flex flex-wrap items-center justify-between gap-4" aria-label="National emergency number">
      <div>
        <h2 className="text-xl font-bold text-fg">National emergency number: 112</h2>
        <p className="text-sm text-fg-secondary mt-1">Police, fire, ambulance and other emergencies across India.</p>
        <a className="text-xs underline text-fg-secondary mt-2 inline-block" href="https://www.mha.gov.in/emergency-response-support-system-erss" target="_blank" rel="noreferrer">
          Ministry of Home Affairs information
        </a>
      </div>
      <a href="tel:112" className="px-6 py-3 rounded-2xl font-black text-sm text-primary-fg bg-danger hover:bg-danger/90 shadow-lg flex items-center justify-center gap-2">
        <PhoneCall className="w-4 h-4" /> Call 112
      </a>
    </section>

    <p className="p-5 rounded-2xl bg-card border border-line text-sm text-fg-secondary">
      Local emergency contacts will appear here after their numbers are confirmed by an official source.
    </p>
  </main>
);
