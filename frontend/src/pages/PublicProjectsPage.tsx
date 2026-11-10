import React, { useState, useEffect } from 'react';
import { Project, Ward } from '../types';
import { api } from '../services/api';
import { LoadErrorBanner } from '../components/common/LoadErrorBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  Building2, MapPin, DollarSign, Clock, CheckCircle,
  User, RefreshCw, ArrowRight, Layers
} from 'lucide-react';

export const PublicProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [selectedWardId, setSelectedWardId] = useState<string>('');
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchProjects = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [pList, wList] = await Promise.all([
        api.getPublicProjects(),
        api.getWards(),
      ]);
      setProjects(pList);
      setWards(wList);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const filtered = selectedWardId
    ? projects.filter((p) => p.ward_id === selectedWardId)
    : projects;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchProjects()} />
      {/* Header Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-cyan-950/30 to-slate-900 border border-cyan-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wider mb-1">
            <Building2 className="w-4 h-4" />
            Public Infrastructure & Capital Works Explorer
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">
            Ward Development Works & Budgets
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Track municipal road overhauls, smart lighting grids, rainwater percolation systems, and community parks.
          </p>
        </div>

        {/* Ward Filter */}
        <div>
          <select
            value={selectedWardId}
            onChange={(e) => setSelectedWardId(e.target.value)}
            className="px-4 py-2.5 rounded-2xl bg-slate-950 border border-slate-700 text-white text-xs font-bold outline-none focus:border-cyan-400"
          >
            <option value="">All Municipal Wards</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                Ward #{w.ward_number}: {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Projects Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {!isLoading && !loadError && filtered.length === 0 && (
          <div className="col-span-full p-10 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
            No public projects have been published yet.
          </div>
        )}
        {filtered.map((p) => (
          <div
            key={p.id}
            className="rounded-3xl bg-slate-900/90 border border-slate-800 hover:border-cyan-500/40 shadow-xl overflow-hidden flex flex-col justify-between transition-all group"
          >
            {p.cover_image_url && (
              <div className="relative h-48 bg-slate-950 overflow-hidden">
                <img
                  src={p.cover_image_url}
                  alt={p.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 right-3">
                  <StatusBadge status={p.status} type="project" />
                </div>
                <div className="absolute bottom-3 left-3 bg-slate-950/80 backdrop-blur-md px-2.5 py-1 rounded-lg text-xs font-mono font-bold text-cyan-300 border border-slate-800">
                  {p.code}
                </div>
              </div>
            )}

            <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-[11px] text-cyan-400 font-bold mb-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {p.ward_number ? `Ward #${p.ward_number}` : 'Ward not assigned'} • {p.location_name || 'Location not specified'}
                </div>
                <h3 className="text-base font-bold text-white group-hover:text-cyan-300 transition-colors">
                  {p.title}
                </h3>
                <p className="text-xs text-slate-400 mt-2 line-clamp-3">{p.description}</p>
              </div>

              <div className="space-y-2 pt-3 border-t border-slate-800 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Physical Completion:</span>
                  <span className="font-bold text-cyan-400">{p.progress_pct}%</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-cyan-400 to-emerald-400 h-full rounded-full"
                    style={{ width: `${p.progress_pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2">
                  <span>Sanctioned Budget:</span>
                  <span className="font-bold text-white">₹{(p.budget_inr / 100000).toFixed(1)} Lakhs</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
