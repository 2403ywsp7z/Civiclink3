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
      <div className="p-8 rounded-3xl bg-gradient-to-r from-card via-success/15 to-card border border-success/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-success uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            Public Transparency & Municipal Governance Directory
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-fg">
            Municipal Leadership & Ward Officials
          </h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1 max-w-2xl">
            Verified public contact channels, responsibilities, and office hours for elected Nagar Sevaks and department commissioners.
          </p>
        </div>

        {/* Filter Tabs */}
        <div className="flex bg-page p-1 rounded-2xl border border-line text-xs">
          <button
            onClick={() => setFilterElected('ALL')}
            className={`px-4 py-2 rounded-xl font-bold transition-all ${
              filterElected === 'ALL' ? 'bg-success text-primary-fg shadow-sm' : 'text-fg-muted hover:text-primary-fg'
            }`}
          >
            All Officials
          </button>
          <button
            onClick={() => setFilterElected('ELECTED')}
            className={`px-4 py-2 rounded-xl font-bold transition-all ${
              filterElected === 'ELECTED' ? 'bg-success text-primary-fg shadow-sm' : 'text-fg-muted hover:text-primary-fg'
            }`}
          >
            Nagar Sevaks (Elected)
          </button>
          <button
            onClick={() => setFilterElected('EXECUTIVE')}
            className={`px-4 py-2 rounded-xl font-bold transition-all ${
              filterElected === 'EXECUTIVE' ? 'bg-success text-primary-fg shadow-sm' : 'text-fg-muted hover:text-primary-fg'
            }`}
          >
            Department Heads
          </button>
        </div>
      </div>

      {/* Directory Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {!isLoading && !loadError && filtered.length === 0 && (
          <div className="col-span-full p-10 rounded-2xl bg-card/60 border border-line text-center text-xs text-fg-muted">
            No municipal officials have been added to the directory yet.
          </div>
        )}
        {filtered.map((o) => (
          <div
            key={o.id}
            className="p-6 rounded-3xl bg-card/90 border border-line hover:border-success/40 shadow-xl space-y-4 transition-all"
          >
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-success to-primary flex items-center justify-center text-xl font-black text-primary-fg shrink-0 shadow-lg">
                {o.name.charAt(0)}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-base text-fg">{o.name}</span>
                  {o.is_elected ? (
                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-warning/15 text-warning border border-warning/40">
                      ELECTED NAGAR SEVAK
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-primary/15 text-primary border border-primary/40">
                      OFFICER
                    </span>
                  )}
                </div>

                <div className="text-xs text-success font-semibold mt-0.5">{o.designation}</div>
                <div className="text-[11px] text-fg-muted">{o.department_name} • {o.ward_name}</div>
              </div>
            </div>

            {o.public_responsibilities && (
              <p className="text-xs text-fg-secondary bg-page/80 p-3 rounded-2xl border border-line/80 leading-relaxed">
                <b>Responsibilities:</b> {o.public_responsibilities}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-fg-muted pt-2 border-t border-line">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-fg-muted" />
                <span className="truncate">{o.official_email || 'Data unavailable'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-fg-muted" />
                <span>{o.official_phone || 'Data unavailable'}</span>
              </div>
              <div className="flex items-center gap-2 sm:col-span-2 text-[11px] text-fg-muted">
                <Clock className="w-3.5 h-3.5 text-fg-muted" />
                <span>{o.office_hours || 'Data unavailable'}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
