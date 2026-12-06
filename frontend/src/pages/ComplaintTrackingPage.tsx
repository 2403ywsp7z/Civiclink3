import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, ClipboardList } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const ComplaintTrackingPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/citizen" replace />;
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <section className="rounded-3xl border border-line bg-card p-6 shadow-lg sm:p-10">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ClipboardList className="h-7 w-7" /></span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-fg">Track a complaint</h1>
        <p className="mt-3 text-base leading-7 text-fg-secondary">Your complaint history and progress are available in the Citizen Dashboard after signing in.</p>
        <p className="mt-5 text-sm leading-6 text-fg-secondary">Sign in to view your complaint status and history, or create a citizen account if you are new to CivicLink.</p>
        <div className="mt-5 flex flex-wrap gap-3"><Link to="/login" state={{ from: '/citizen' }} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-fg hover:bg-primary-hover">Sign in <ArrowRight className="h-4 w-4" /></Link><Link to="/register" state={{ from: '/citizen' }} className="inline-flex min-h-11 items-center rounded-lg border border-line bg-card px-4 text-sm font-semibold text-fg hover:bg-card-muted">Create citizen account</Link></div>
        <Link to="/#services" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline">Browse civic services <ArrowRight className="h-4 w-4" /></Link>
      </section>
    </main>
  );
};
