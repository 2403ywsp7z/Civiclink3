import React, { useState, useEffect } from 'react';
import { EmergencyService } from '../types';
import { api } from '../services/api';
import { LoadErrorBanner } from '../components/common/LoadErrorBanner';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  PhoneCall, ShieldAlert, AlertTriangle, Clock, MapPin,
  Flame, HeartPulse, Shield, Radio, RefreshCw
} from 'lucide-react';

export const PublicEmergencyPage: React.FC = () => {
  const [services, setServices] = useState<EmergencyService[]>([]);
  const [selectedCat, setSelectedCat] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchEmergencies = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getEmergencyServices();
      setServices(data);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEmergencies();
  }, []);

  const filtered = selectedCat
    ? services.filter((s) => s.category.toLowerCase().includes(selectedCat.toLowerCase()))
    : services;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchEmergencies()} />
      {/* Header Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-rose-950 via-slate-900 to-rose-950 border border-rose-500/40 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-rose-400 uppercase tracking-widest mb-1">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
            Emergency Contacts
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">
            Municipal Emergency Helplines
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Direct public dispatch channels for Trauma Care, Fire, Police, Disaster Response, and Municipal Control Cells.
          </p>
        </div>

        <button
          onClick={fetchEmergencies}
          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 border border-slate-700"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh Status
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {['', 'Ambulance', 'Police', 'Fire', 'Disaster', 'Women'].map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCat(cat)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedCat === cat
                ? 'bg-rose-600 text-white shadow-lg'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
            }`}
          >
            {cat || 'All Emergency Services'}
          </button>
        ))}
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {!isLoading && !loadError && filtered.length === 0 && (
          <div className="col-span-full p-10 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
            No emergency contacts have been added yet. Use the national emergency number 112 in an emergency.
          </div>
        )}
        {filtered.map((s) => (
          <div
            key={s.id}
            className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 hover:border-rose-500/40 shadow-xl transition-all space-y-4 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-400 bg-rose-950/60 px-2.5 py-0.5 rounded border border-rose-800">
                  {s.category}
                </span>
                <StatusBadge status={s.availability_status} type="emergency" size="sm" />
              </div>

              <h3 className="text-base font-bold text-white">{s.name}</h3>
              {s.notes && <p className="text-xs text-slate-400 mt-1">{s.notes}</p>}

              <div className="mt-4 p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-500">Helpline:</span>
                  <span className="font-bold text-white font-mono text-sm">{s.helpline_number}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-500">Response Speed:</span>
                  {s.average_response_mins !== null && s.average_response_mins !== undefined ? (
                    <span className="font-bold text-emerald-400">~{s.average_response_mins} mins (as published)</span>
                  ) : (
                    <span className="text-slate-500">Data unavailable</span>
                  )}
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-500">Live status feed:</span>
                  <span className="text-[10px] text-slate-400">
                    {s.is_live_connected ? 'Connected' : 'Live data unavailable'}
                  </span>
                </div>
              </div>
            </div>

            <a
              href={`tel:${s.helpline_number.split('/')[0].trim()}`}
              className="w-full py-3 rounded-2xl font-black text-xs text-white bg-rose-600 hover:bg-rose-500 shadow-lg flex items-center justify-center gap-2 transition-all"
            >
              <PhoneCall className="w-4 h-4" />
              Direct Emergency Call ({s.helpline_number.split('/')[0].trim()})
            </a>
          </div>
        ))}
      </div>
    </div>
  );
};
