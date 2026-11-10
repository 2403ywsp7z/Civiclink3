import React, { useState, useEffect } from 'react';
import { CleaningSchedule, Ward } from '../types';
import { api } from '../services/api';
import { LoadErrorBanner } from '../components/common/LoadErrorBanner';
import { Calendar, Trash2, Clock, Phone, MapPin, CheckCircle, RefreshCw } from 'lucide-react';

export const CleaningSchedulePage: React.FC = () => {
  const [schedules, setSchedules] = useState<CleaningSchedule[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [selectedWardId, setSelectedWardId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchCleaning = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [s, w] = await Promise.all([
        api.getCleaningSchedules(selectedWardId || undefined),
        api.getWards(),
      ]);
      setSchedules(s);
      setWards(w);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCleaning();
  }, [selectedWardId]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchCleaning()} />
      {/* Header Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-emerald-950/30 to-slate-900 border border-emerald-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1">
            <Calendar className="w-4 h-4" />
            Ward Sanitation & Door-to-Door Cleaning Rosters
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">
            Ward Cleaning & Waste Collection
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Live schedule of mechanized street sweeping, drainage desilting, and segregated waste collection trucks.
          </p>
        </div>

        {/* Filter */}
        <div>
          <select
            value={selectedWardId}
            onChange={(e) => setSelectedWardId(e.target.value)}
            className="px-4 py-2.5 rounded-2xl bg-slate-950 border border-slate-700 text-white text-xs font-bold outline-none focus:border-emerald-400"
          >
            <option value="">All Ward Schedules</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                Ward #{w.ward_number}: {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Schedules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {!isLoading && !loadError && schedules.length === 0 && (
          <div className="col-span-full p-10 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
            No cleaning schedules have been published yet.
          </div>
        )}
        {schedules.map((s) => (
          <div
            key={s.id}
            className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 shadow-xl space-y-4 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-white">{s.area_name}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                s.status === 'IN_PROGRESS'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              }`}>
                {s.status}
              </span>
            </div>

            <div className="text-xs font-semibold text-emerald-400">{s.service_type}</div>
            {s.route_details && (
              <p className="text-xs text-slate-400 leading-relaxed bg-slate-950/80 p-3 rounded-2xl border border-slate-800/60">
                <b>Route:</b> {s.route_details}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 pt-2 border-t border-slate-800">
              <div>
                <span className="text-[10px] text-slate-500 block">Timings:</span>
                <span className="font-bold font-mono">{s.start_time} - {s.end_time}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block">Assigned Squad:</span>
                <span className="font-bold">{s.assigned_team}</span>
              </div>
              {s.supervisor_contact && (
                <div className="col-span-2 text-[11px] text-slate-400 flex items-center gap-1.5 pt-1">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
                  Supervisor: {s.supervisor_name} ({s.supervisor_contact})
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
