import React from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Camera, Droplets, Lightbulb, MapPin, Recycle, ShieldCheck, Waves, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ComplaintCategory } from '../types';

const SERVICES: Record<ComplaintCategory, { title: string; description: string; icon: React.ElementType }> = {
  ROADS_POTHOLES: { title: 'Road & Pothole Complaints', description: 'Report a pothole, damaged road surface, or other road safety issue in your ward.', icon: Wrench },
  WATER_LEAKAGE: { title: 'Water Supply Issues', description: 'Report a water leak or interruption affecting your neighbourhood.', icon: Droplets },
  GARBAGE_WASTE: { title: 'Garbage & Waste Management', description: 'Report uncollected waste, overflowing bins, or a sanitation concern.', icon: Recycle },
  STREETLIGHTS: { title: 'Streetlight Complaints', description: 'Report a streetlight that is damaged or not working.', icon: Lightbulb },
  DRAINAGE: { title: 'Drainage Issues', description: 'Report a blocked drain, waterlogging, or drainage damage.', icon: Waves },
  SANITATION: { title: 'Sanitation Services', description: 'Report a public cleanliness or sanitation issue in your ward.', icon: ShieldCheck },
  PUBLIC_PROPERTY: { title: 'Public Infrastructure', description: 'Report damage to a public park, footpath, or other civic property.', icon: MapPin },
  ELECTRICITY: { title: 'Electricity Issues', description: 'Report a public electrical fault or damaged civic equipment.', icon: Lightbulb },
  HEALTH: { title: 'Public Health Concern', description: 'Report a public health or vector concern for municipal review.', icon: ShieldCheck },
  OTHER: { title: 'Other Civic Issue', description: 'Tell the municipal team about a civic issue that does not fit another category.', icon: Camera },
};

export const ServiceEntryPage: React.FC = () => {
  const { category = '' } = useParams();
  const { isAuthenticated } = useAuth();
  const key = category.toUpperCase() as ComplaintCategory;
  const service = SERVICES[key];
  if (!service) return <Navigate to="/" replace />;
  if (isAuthenticated) return <Navigate to={`/citizen/report?category=${key}`} replace />;
  const Icon = service.icon;

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <Link to="/#services" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft className="h-4 w-4" /> All civic services</Link>
      <section className="mt-6 rounded-3xl border border-line bg-card p-6 shadow-lg sm:p-10">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Icon className="h-7 w-7" /></span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-fg">{service.title}</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-fg-secondary">{service.description}</p>
        <div className="mt-8 rounded-2xl border border-primary/20 bg-primary/5 p-5">
          <h2 className="font-semibold text-fg">Ready to report this issue?</h2>
          <p className="mt-1 text-sm leading-6 text-fg-secondary">Sign in to open the complaint form, or create a citizen account to get started.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/login" state={{ from: `/citizen/report?category=${key}` }} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg hover:bg-primary-hover">Sign in to report <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/register" state={{ from: `/citizen/report?category=${key}` }} className="inline-flex min-h-11 items-center rounded-lg border border-line bg-card px-4 text-sm font-semibold text-fg hover:bg-card-muted">Create citizen account</Link>
          </div>
        </div>
        <Link to="/emergency" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Need urgent help? View emergency information <ArrowRight className="h-4 w-4" /></Link>
      </section>
    </main>
  );
};
