import React, { useState, useEffect } from 'react';
import { MunicipalOfficial } from '../types';
import { api } from '../services/api';
import { LoadErrorBanner } from '../components/common/LoadErrorBanner';
import {
  Compass, Mail, Phone, Clock, MapPin, Building2,
  ShieldCheck, Award, UserCheck, RefreshCw
} from 'lucide-react';

export const PublicDirectoryPage: React.FC = () => {
  const [officials, setOfficials] = useState<MunicipalOfficial[]>([]);
  const [filterElected, setFilterElected] = useState<'ALL' | 'ELECTED' | 'EXECUTIVE'>('ALL');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchOfficials = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getMunicipalOfficials();
      setOfficials(data);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOfficials();
  }, []);

  const filtered = officials.filter((o) => {
    if (filterElected === 'ELECTED') return o.is_elected;
    if (filterElected === 'EXECUTIVE') return !o.is_elected;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchOfficials()} />
      {/* Header Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-emerald-950/30 to-slate-900 border border-emerald-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            Public Transparency & Municipal Governance Directory
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">
            Municipal Leadership & Ward Officials
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Verified public contact channels, responsibilities, and office hours for elected Nagar Sevaks and department commissioners.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex bg-slate-950 p-1 rounded-2xl border border-slate-800 text-xs">
          <button
            onClick={() => setFilterElected('ALL')}
            className={`px-4 py-2 rounded-xl font-bold transition-all ${
              filterElected === 'ALL' ? 'bg-emerald-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            All Officials
          </button>
          <button
            onClick={() => setFilterElected('ELECTED')}
            className={`px-4 py-2 rounded-xl font-bold transition-all ${
              filterElected === 'ELECTED' ? 'bg-emerald-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Nagar Sevaks (Elected)
          </button>
          <button
            onClick={() => setFilterElected('EXECUTIVE')}
            className={`px-4 py-2 rounded-xl font-bold transition-all ${
              filterElected === 'EXECUTIVE' ? 'bg-emerald-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Department Heads
          </button>
        </div>
      </div>

      {/* Directory Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {!isLoading && !loadError && filtered.length === 0 && (
          <div className="col-span-full p-10 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
            No municipal officials have been added to the directory yet.
          </div>
        )}
        {filtered.map((o) => (
          <div
            key={o.id}
            className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 hover:border-emerald-500/40 shadow-xl space-y-4 transition-all"
          >
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-500 to-cyan-600 flex items-center justify-center text-xl font-black text-white shrink-0 shadow-lg">
                {o.name.charAt(0)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base text-white">{o.name}</span>
                  {o.is_elected ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      ELECTED NAGAR SEVAK
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                      OFFICER
                    </span>
                  )}
                </div>

                <div className="text-xs text-emerald-400 font-semibold mt-0.5">{o.designation}</div>
                <div className="text-[11px] text-slate-400">{o.department_name} • {o.ward_name}</div>
              </div>
            </div>

            {o.public_responsibilities && (
              <p className="text-xs text-slate-300 bg-slate-950/80 p-3 rounded-2xl border border-slate-800/80 leading-relaxed">
                <b>Responsibilities:</b> {o.public_responsibilities}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-400 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-slate-500" />
                <span className="truncate">{o.official_email || 'Data unavailable'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-slate-500" />
                <span>{o.official_phone || 'Data unavailable'}</span>
              </div>
              <div className="flex items-center gap-2 sm:col-span-2 text-[11px] text-slate-400">
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                <span>{o.office_hours || 'Data unavailable'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
