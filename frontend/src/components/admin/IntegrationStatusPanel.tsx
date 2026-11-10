import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { IntegrationInfo, IntegrationStatus } from '../../types';
import { AlertTriangle, RefreshCw } from 'lucide-react';

const LABELS: Record<keyof IntegrationStatus, string> = {
  storage: 'File Storage',
  email: 'Email (SendGrid)',
  sms: 'SMS (Twilio)',
  maps: 'Maps',
  evidence_verification: 'Evidence Checks',
};

/** Live view of GET /system/integrations: what is actually configured (no secrets). */
export const IntegrationStatusPanel: React.FC = () => {
  const [data, setData] = useState<IntegrationStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const load = async () => {
    setIsLoading(true);
    setError(null);
    try {
      setData(await api.getIntegrations());
    } catch (e: any) {
      setData(null);
      setError(e?.message || 'Integration status could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (isLoading) {
    return (
      <div className="text-xs text-slate-400 flex items-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin" /> Loading integration status…
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300 flex items-center justify-between">
        <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</span>
        <button onClick={load} className="px-3 py-1 rounded-lg bg-slate-800 text-slate-200 font-bold">Retry</button>
      </div>
    );
  }

  const badge = (info: IntegrationInfo) =>
    info.enabled && info.missing_settings.length === 0 ? (
      <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-mono">ENABLED</span>
    ) : info.enabled ? (
      <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-400 border border-amber-800 font-mono">LIMITED</span>
    ) : (
      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">DISABLED</span>
    );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
      {(Object.keys(LABELS) as Array<keyof IntegrationStatus>).map((key) => {
        const info = data[key];
        if (!info) return null;
        return (
          <div key={key} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-200">{LABELS[key]}</span>
              {badge(info)}
            </div>
            {info.provider && <p className="text-slate-400">Provider: {info.provider}</p>}
            {info.active_provider && (
              <p className="text-slate-400">
                Active: {info.active_provider}
                {info.requested_provider && info.requested_provider !== info.active_provider
                  ? ` (requested: ${info.requested_provider})`
                  : ''}
              </p>
            )}
            {info.missing_settings.length > 0 && (
              <p className="text-amber-300">Missing in backend/.env: {info.missing_settings.join(', ')}</p>
            )}
            {info.note && <p className="text-slate-500">{info.note}</p>}
          </div>
        );
      })}
    </div>
  );
};
