import React, { useState, useEffect } from 'react';
import { Announcement, Ward } from '../types';
import { api } from '../services/api';
import { LoadErrorBanner } from '../components/common/LoadErrorBanner';
import { Megaphone, Pin, Clock, MapPin, RefreshCw } from 'lucide-react';

export const PublicAnnouncementsPage: React.FC = () => {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [selectedWardId, setSelectedWardId] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchAnnouncements = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [a, w] = await Promise.all([
        api.getAnnouncements(selectedWardId || undefined),
        api.getWards(),
      ]);
      setAnnouncements(a);
      setWards(w);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, [selectedWardId]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchAnnouncements()} />
      {/* Header Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-cyan-950/30 to-slate-900 border border-cyan-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-400 uppercase tracking-wider mb-1">
            <Megaphone className="w-4 h-4" />
            Official Municipal Broadcasts & Citizen Alerts
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">
            Civic Announcements
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Citywide notifications, water maintenance schedules, waste segregation guidelines, and ward updates.
          </p>
        </div>

        {/* Filter by Ward */}
        <div>
          <select
            value={selectedWardId}
            onChange={(e) => setSelectedWardId(e.target.value)}
            className="px-4 py-2.5 rounded-2xl bg-slate-950 border border-slate-700 text-white text-xs font-bold outline-none focus:border-cyan-400"
          >
            <option value="">All Announcements (Citywide + Wards)</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                Ward #{w.ward_number}: {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Announcements List */}
      <div className="space-y-4 max-w-4xl mx-auto">
        {!isLoading && !loadError && announcements.length === 0 && (
          <div className="col-span-full p-10 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
            No announcements have been published yet.
          </div>
        )}
        {announcements.map((a) => (
          <div
            key={a.id}
            className={`p-6 rounded-3xl border shadow-xl space-y-3 transition-all ${
              a.is_pinned
                ? 'bg-slate-900/90 border-cyan-500/50 ring-1 ring-cyan-500/30'
                : 'bg-slate-900/70 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {a.is_pinned && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 flex items-center gap-1">
                    <Pin className="w-3 h-3" /> Pinned
                  </span>
                )}
                {a.ward_number ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                    Ward #{a.ward_number}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-950/60 text-purple-300 border border-purple-800">
                    Citywide Broadcast
                  </span>
                )}
              </div>

              <span className="text-[10px] font-mono text-slate-500">
                {new Date(a.publish_date).toLocaleDateString()}
              </span>
            </div>

            <h3 className="text-base font-bold text-white">{a.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{a.content}</p>

            <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800/80 flex items-center justify-between">
              <span>Author: {a.author_name || 'Data unavailable'}</span>
              <span className="text-cyan-400 font-semibold">{a.department_name || 'Department not specified'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
