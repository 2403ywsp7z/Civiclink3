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
      <div className="text-xs text-fg-muted flex items-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin" /> Loading integration status…
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="p-4 rounded-2xl bg-danger/15 border border-danger/30 text-xs text-danger flex items-center justify-between">
        <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</span>
        <button onClick={load} className="px-3 py-1 rounded-lg bg-card-muted text-fg font-bold">Retry</button>
      </div>
    );
  }

  const badge = (info: IntegrationInfo) =>
    info.enabled && info.missing_settings.length === 0 ? (
      <span className="px-2 py-0.5 rounded bg-success/15 text-success border border-success/30 font-mono">ENABLED</span>
    ) : info.enabled ? (
      <span className="px-2 py-0.5 rounded bg-warning/15 text-warning border border-warning/30 font-mono">LIMITED</span>
    ) : (
      <span className="px-2 py-0.5 rounded bg-card-muted text-fg-secondary border border-line font-mono">DISABLED</span>
    );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
      {(Object.keys(LABELS) as Array<keyof IntegrationStatus>).map((key) => {
        const info = data[key];
        if (!info) return null;
        return (
          <div key={key} className="p-4 rounded-2xl bg-page border border-line space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-fg">{LABELS[key]}</span>
              {badge(info)}
            </div>
            {info.provider && <p className="text-fg-muted">Provider: {info.provider}</p>}
            {info.active_provider && (
              <p className="text-fg-muted">
                Active: {info.active_provider}
                {info.requested_provider && info.requested_provider !== info.active_provider
                  ? ` (requested: ${info.requested_provider})`
                  : ''}
              </p>
            )}
            {info.missing_settings.length > 0 && (
              <p className="text-warning">Missing in backend/.env: {info.missing_settings.join(', ')}</p>
            )}
            {info.note && <p className="text-fg-muted">{info.note}</p>}
          </div>
        );
      })}
    </div>
  );
};
