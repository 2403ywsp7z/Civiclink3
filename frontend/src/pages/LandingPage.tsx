import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight, Building2, ClipboardList, Construction,
  Droplets, Lightbulb, MapPin, PhoneCall, Recycle, ShieldCheck, Waves,
} from 'lucide-react';
import { api } from '../services/api';
import type { Project, Ward } from '../types';

const SERVICE_CARDS = [
  { category: 'ROADS_POTHOLES', title: 'Road & pothole complaints', summary: 'Report damaged roads and road hazards.', icon: Construction },
  { category: 'WATER_LEAKAGE', title: 'Water supply issues', summary: 'Report leaks and interruptions.', icon: Droplets },
  { category: 'GARBAGE_WASTE', title: 'Garbage & waste', summary: 'Report overflowing bins and missed collection.', icon: Recycle },
  { category: 'STREETLIGHTS', title: 'Streetlight complaints', summary: 'Report streetlights that need attention.', icon: Lightbulb },
  { category: 'DRAINAGE', title: 'Drainage & sanitation', summary: 'Report blocked drains and waterlogging.', icon: Waves },
  { category: 'PUBLIC_PROPERTY', title: 'Public infrastructure', summary: 'Report damage to civic facilities and parks.', icon: Building2 },
] as const;

export const LandingPage: React.FC = () => {
  const location = useLocation();
  const [wards, setWards] = useState<Ward[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [wardState, setWardState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [projectState, setProjectState] = useState<'loading' | 'loaded' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    api.getWards()
      .then((items) => { if (active) { setWards(items); setWardState('loaded'); } })
      .catch(() => { if (active) setWardState('error'); });
    api.getPublicProjects()
      .then((items) => { if (active) { setProjects(items); setProjectState('loaded'); } })
      .catch(() => { if (active) setProjectState('error'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!location.hash) return;
    const id = decodeURIComponent(location.hash.slice(1));
    window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [location.pathname, location.hash]);

  const statText = (state: 'loading' | 'loaded' | 'error', value: number | undefined) => {
    if (state === 'loading') return 'Loading…';
    if (state === 'error') return 'Data unavailable';
    return (value ?? 0).toLocaleString('en-IN');
  };

  return (
    <div className="bg-page text-fg">
      <section className="relative isolate overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-primary/15 via-page to-page" />
        <div className="mx-auto grid min-h-[500px] max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:px-8 lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-card px-3 py-1.5 text-xs font-semibold text-primary"><span className="h-2 w-2 rounded-full bg-primary" /> Civic services for your neighbourhood</p>
            <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-fg sm:text-5xl lg:text-[3.5rem]">Your City. Your Voice. Your <span className="text-primary">CivicLink.</span></h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-fg-secondary sm:text-lg">A simpler way to find city services, report local issues, and follow municipal work across your ward.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/services/ROADS_POTHOLES" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-fg shadow-sm transition hover:bg-primary-hover">Report an issue <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/#services" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-line bg-card px-5 py-3 text-sm font-bold text-fg transition hover:bg-card-muted">Explore civic services</Link>
            </div>
            <p className="mt-4 max-w-xl text-xs leading-5 text-fg-muted">Complaint submission opens after citizen account access is restored. No report is submitted from this page.</p>
          </div>
          <div className="rounded-3xl border border-line bg-card/90 p-6 shadow-xl sm:p-8">
            <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="h-5 w-5" /></span><div><p className="text-sm font-semibold text-fg">Civic services, in one place</p><p className="text-xs text-fg-muted">Find the right place to start</p></div></div>
            <div className="mt-6 space-y-3">
              {[
                ['Find a service', 'Choose a civic issue or public service.'],
                ['Share the right details', 'Select the affected ward and location.'],
                ['Follow public work', 'See published projects and ward information.'],
              ].map(([title, detail], index) => <div key={title} className="flex gap-3 rounded-xl bg-page p-3.5"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index + 1}</span><div><p className="text-sm font-semibold text-fg">{title}</p><p className="mt-0.5 text-xs leading-5 text-fg-muted">{detail}</p></div></div>)}
            </div>
            <Link to="/emergency" className="mt-5 flex min-h-11 items-center justify-between rounded-xl border border-danger/25 bg-danger/5 px-4 text-sm font-semibold text-danger hover:bg-danger/10"><span className="flex items-center gap-2"><PhoneCall className="h-4 w-4" /> Emergency help</span><ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      <section id="services" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-primary">Quick civic services</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-fg sm:text-3xl">What do you need help with?</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-fg-secondary">Choose a service to see the relevant information and complaint category.</p></div><Link to="/emergency" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-danger hover:underline">Emergency assistance <ArrowRight className="h-4 w-4" /></Link></div>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICE_CARDS.map(({ category, title, summary, icon: Icon }) => <Link key={category} to={`/services/${category}`} className="group rounded-2xl border border-line bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-fg"><Icon className="h-5 w-5" /></span><h3 className="mt-4 text-base font-semibold text-fg">{title}</h3><p className="mt-1 text-sm leading-6 text-fg-secondary">{summary}</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">Open service <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span></Link>)}
          <Link to="/emergency" className="group rounded-2xl border border-danger/25 bg-danger/5 p-5 transition hover:-translate-y-0.5 hover:shadow-lg"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger/10 text-danger"><PhoneCall className="h-5 w-5" /></span><h3 className="mt-4 text-base font-semibold text-fg">Emergency assistance</h3><p className="mt-1 text-sm leading-6 text-fg-secondary">Find verified emergency information and call the national number.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-danger">Get help <ArrowRight className="h-4 w-4" /></span></Link>
          <Link to="/track" className="group rounded-2xl border border-line bg-card p-5 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="h-5 w-5" /></span><h3 className="mt-4 text-base font-semibold text-fg">Track complaints</h3><p className="mt-1 text-sm leading-6 text-fg-secondary">Return to your citizen dashboard to view submitted complaints.</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">Open tracking <ArrowRight className="h-4 w-4" /></span></Link>
        </div>
      </section>

      <section className="border-y border-line bg-card/50">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
          <div><p className="text-sm font-semibold text-primary">How CivicLink works</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">A clear path from issue to update</h2><p className="mt-3 text-sm leading-6 text-fg-secondary">The app connects residents and municipal teams through ward-scoped complaint and project records.</p></div>
          <div className="grid gap-3 sm:grid-cols-3">{[
            ['Choose a service', 'Start with the issue or public service that fits your need.'],
            ['Share its location', 'Choose a ward and provide the issue details when reporting is available.'],
            ['Follow progress', 'Check published project updates and complaint history in your account.'],
          ].map(([title, body], index) => <article key={title} className="rounded-2xl border border-line bg-card p-4"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{index + 1}</div><h3 className="mt-3 text-sm font-semibold text-fg">{title}</h3><p className="mt-1 text-xs leading-5 text-fg-secondary">{body}</p></article>)}</div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-primary">Live public information</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">Civic records available now</h2></div><p className="text-xs text-fg-muted">Counts come from current public API records.</p></div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { title: 'Published wards', state: wardState, value: wards.length, icon: MapPin },
            { title: 'Ward boundaries', state: wardState, value: wards.filter((ward) => ward.has_boundary && ward.verification_status === 'VERIFIED_NAME_PRESENT').length, icon: ShieldCheck },
            { title: 'Public projects', state: projectState, value: projects.length, icon: Building2 },
          ].map(({ title, state, value, icon: Icon }) => <article key={title} className="rounded-2xl border border-line bg-card p-5"><Icon className="h-5 w-5 text-primary" /><p className="mt-4 text-sm text-fg-secondary">{title}</p><p className="mt-1 text-3xl font-bold tabular-nums text-fg">{state === 'loading' ? '…' : state === 'error' ? '—' : value.toLocaleString('en-IN')}</p>{state === 'error' && <p className="mt-1 text-xs text-fg-muted">Data unavailable</p>}</article>)}
        </div>
      </section>

      <section id="wards" className="scroll-mt-24 border-y border-line bg-card/50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-primary">Ward information</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">Your neighbourhood, clearly mapped</h2><p className="mt-2 text-sm text-fg-secondary">Published ward information and verified boundaries come from municipal records.</p></div><Link to="/wards" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline">View all wards <ArrowRight className="h-4 w-4" /></Link></div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {wardState === 'loading' && <p className="text-sm text-fg-muted">Loading ward information…</p>}
            {wardState === 'error' && <p className="text-sm text-fg-muted">Ward information is unavailable right now.</p>}
            {wardState === 'loaded' && wards.length === 0 && <p className="text-sm text-fg-muted">No ward records have been published yet.</p>}
            {wards.slice(0, 4).map((ward) => <Link to="/wards" key={ward.id} className="rounded-xl border border-line bg-card p-4 hover:border-primary/40"><p className="text-xs font-semibold text-fg-muted">Ward {ward.ward_number}</p><p className="mt-1 font-semibold text-fg">{ward.name}</p><p className="mt-2 text-xs text-fg-secondary">{ward.zone || 'Zone information unavailable'}</p></Link>)}
          </div>
        </div>
      </section>

      <section id="updates" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-primary">Development updates</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">Published municipal projects</h2><p className="mt-2 text-sm text-fg-secondary">Recent public project records from the CivicLink database.</p></div><Link to="/projects" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary hover:underline">Browse projects <ArrowRight className="h-4 w-4" /></Link></div>
        {projectState === 'loading' && <p className="mt-6 text-sm text-fg-muted">Loading public projects…</p>}
        {projectState === 'error' && <p className="mt-6 rounded-xl border border-line bg-card p-4 text-sm text-fg-secondary">Public project updates are unavailable right now.</p>}
        {projectState === 'loaded' && projects.length === 0 && <p className="mt-6 rounded-xl border border-line bg-card p-4 text-sm text-fg-secondary">No public project updates have been published yet.</p>}
        <div className="mt-6 grid gap-4 md:grid-cols-3">{projects.slice(0, 3).map((project) => <Link key={project.id} to="/projects" className="rounded-2xl border border-line bg-card p-5 transition hover:border-primary/40 hover:shadow-md"><p className="text-xs font-semibold text-primary">{project.status.split('_').join(' ')}</p><h3 className="mt-2 font-semibold text-fg">{project.title}</h3><p className="mt-2 line-clamp-2 text-sm leading-6 text-fg-secondary">{project.description || 'Project details are available in the public project directory.'}</p><span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">View project <ArrowRight className="h-4 w-4" /></span></Link>)}</div>
      </section>

      <section className="border-y border-danger/20 bg-danger/5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-4 py-10 sm:px-6 lg:px-8">
          <div><p className="text-sm font-semibold text-danger">Emergency contacts</p><h2 className="mt-1 text-xl font-bold text-fg">Need urgent help?</h2><p className="mt-1 text-sm text-fg-secondary">Call India's national emergency number for urgent assistance.</p></div>
          <div className="flex flex-wrap items-center gap-3"><a href="tel:112" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-danger px-5 text-sm font-bold text-primary-fg hover:bg-danger/90"><PhoneCall className="h-4 w-4" /> Call 112</a><Link to="/emergency" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-danger/30 bg-card px-5 text-sm font-semibold text-danger hover:bg-danger/5">More information <ArrowRight className="h-4 w-4" /></Link></div>
        </div>
      </section>

      <section id="about" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-[1fr_1.2fr] md:items-center">
          <div><p className="text-sm font-semibold text-primary">About CivicLink</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-fg">A shared view of local civic work</h2></div>
          <div><p className="text-sm leading-7 text-fg-secondary">CivicLink connects citizens and municipal teams through ward-scoped service information, complaint workflows, public project records, and status updates. Public pages show only records available through CivicLink's public endpoints.</p><div className="mt-5 flex flex-wrap gap-3"><Link to="/directory" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-card px-4 text-sm font-semibold text-fg hover:bg-card-muted">Municipal directory <ArrowRight className="h-4 w-4" /></Link><Link to="/announcements" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-card px-4 text-sm font-semibold text-fg hover:bg-card-muted">Public announcements <ArrowRight className="h-4 w-4" /></Link></div></div>
        </div>
      </section>
    </div>
  );
};
