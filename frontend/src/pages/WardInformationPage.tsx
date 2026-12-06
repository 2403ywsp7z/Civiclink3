import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { PublicWardMap } from '../components/maps/PublicWardMap';
import { LoadErrorBanner } from '../components/common/LoadErrorBanner';
import type { Ward } from '../types';

export const WardInformationPage: React.FC = () => {
  const [wards, setWards] = useState<Ward[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadWards = async () => {
    setLoading(true);
    setError(null);
    try { setWards(await api.getWards()); }
    catch { setError('Ward information could not be loaded. Please try again.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { void loadWards(); }, []);

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold text-primary">Your neighbourhood</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-fg">Ward information</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-fg-secondary">Browse ward records and published boundaries. Missing information is shown as unavailable.</p></div>
        <button type="button" onClick={() => void loadWards()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-card px-4 text-sm font-semibold text-fg hover:bg-card-muted"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
      </header>
      {error && <LoadErrorBanner message={error} onRetry={() => void loadWards()} />}
      <section className="rounded-3xl border border-line bg-card p-4 sm:p-6"><h2 className="mb-4 text-lg font-semibold text-fg">Published ward boundaries</h2><PublicWardMap /></section>
      {loading && <p className="flex items-center gap-2 text-sm text-fg-muted"><RefreshCw className="h-4 w-4 animate-spin" /> Loading ward information…</p>}
      {!loading && !error && wards.length === 0 && <p className="rounded-2xl border border-line bg-card p-6 text-sm text-fg-secondary">No ward information has been published yet.</p>}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {wards.map((ward) => <article key={ward.id} className="rounded-2xl border border-line bg-card p-5">
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">Ward {ward.ward_number}</p><h2 className="mt-1 text-lg font-semibold text-fg">{ward.name}</h2></div><MapPin className="h-5 w-5 shrink-0 text-primary" /></div>
          {ward.zone && <p className="mt-2 text-sm text-fg-secondary">Zone: {ward.zone}</p>}
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm"><div><dt className="text-xs text-fg-muted">Population</dt><dd className="mt-1 font-medium text-fg">{ward.population == null ? 'Data unavailable' : ward.population.toLocaleString('en-IN')}</dd></div><div><dt className="text-xs text-fg-muted">Boundary</dt><dd className="mt-1 font-medium text-fg">{ward.has_boundary ? 'Available' : 'Not published'}</dd></div></dl>
        </article>)}
      </section>
      <p className="text-xs text-fg-muted">Looking for another service? <Link to="/#services" className="font-semibold text-primary hover:underline">Browse citizen services</Link>.</p>
    </main>
  );
};
