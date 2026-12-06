import React, { useState, useEffect } from 'react';
import { AuditLogItem } from '../../types';
import { api, isAbortError } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { LoadErrorBanner } from '../common/LoadErrorBanner';
import { StatusBadge } from '../common/StatusBadge';
import {
  ShieldAlert, Clock, User, FileText, Search, RefreshCw, ChevronDown, ChevronUp
} from 'lucide-react';

const humanize = (value: string) => value.toLowerCase().split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');

const stateSummary = (raw: string | null | undefined): Array<[string, string]> => {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [['Details', 'Details unavailable']];
    const record = value as Record<string, unknown>;
    const labels: Record<string, string> = {
      status: 'Status', remarks: 'Notes', rating: 'Rating', role: 'Role',
      title: 'Title', action: 'Action', module: 'Area',
    };
    return Object.entries(record)
      .filter(([key, item]) => labels[key] && (typeof item === 'string' || typeof item === 'number'))
      .map(([key, item]) => [labels[key], typeof item === 'string' ? humanize(item) : String(item)]);
  } catch {
    return [['Details', 'Details unavailable']];
  }
};

export const AuditLogViewer: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [moduleFilter, setModuleFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const action = useDebouncedValue(search.trim(), 300);
  const [nonce, setNonce] = useState(0);
  const fetchLogs = () => setNonce((n) => n + 1);

  useEffect(() => {
    const ctrl = new AbortController();
    setIsLoading(true);
    setLoadError(null);
    api.withSignal(ctrl.signal)
      .getAuditLogs({ module: moduleFilter || undefined, action: action || undefined })
      .then((data) => { setLogs(data); setIsLoading(false); })
      .catch((e) => {
        if (isAbortError(e)) return;
        setLoadError(e instanceof Error ? e.message : 'Request failed.');
        setIsLoading(false);
      });
    return () => ctrl.abort();
  }, [moduleFilter, action, nonce]);

  return (
    <div className="p-6 rounded-3xl bg-card/90 border border-primary/30 shadow-2xl space-y-6">
      <LoadErrorBanner message={loadError} onRetry={() => fetchLogs()} />
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-line">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-primary/15 text-primary border border-primary/30">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <h3 className="text-lg font-bold text-fg tracking-tight">
              Immutable Governance Audit Trail
            </h3>
          </div>
          <p className="text-xs text-fg-muted mt-1">
            A record of important changes made in CivicLink.
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-page border border-line text-fg text-xs outline-none focus:border-primary"
          >
            <option value="">All Modules</option>
            <option value="complaints">Complaints</option>
            <option value="projects">Projects</option>
            <option value="users">Users & Roles</option>
            <option value="auth">Authentication</option>
            <option value="reels">Reels</option>
            <option value="cleaning">Cleaning</option>
          </select>

          <label htmlFor="audit-search" className="sr-only">Search by action</label>
          <input
            id="audit-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search changes"
            className="h-9 w-56 rounded-xl border border-line-strong bg-field px-3 text-xs text-fg placeholder:text-fg-muted outline-none focus:ring-2 focus:ring-focus"
          />
          <button
            type="button"
            onClick={fetchLogs}
            aria-label="Refresh audit log"
            className="p-2 rounded-xl bg-card-muted text-fg-secondary hover:text-fg"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Logs Table / Feed */}
      <div className="divide-y divide-line/60 max-h-[600px] overflow-y-auto pr-1">
        {logs.length === 0 ? (
          <div className="py-12 text-center text-xs text-fg-muted">
            No audit records matching criteria.
          </div>
        ) : (
          logs.map((log) => {
            const isExpanded = expandedId === log.id;
            return (
              <div key={log.id} className="py-3.5 hover:bg-card-muted/30 px-3 rounded-xl transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-primary font-bold text-xs">
                      {(log.actor_name || '?').charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-fg">{log.actor_name || 'Unknown actor'}</span>
                        <StatusBadge status={log.actor_role} type="role" size="sm" />
                      </div>
                      <span className="text-[11px] text-primary font-mono font-bold">
                        {humanize(log.action)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <span className="text-[10px] text-fg-muted font-mono block">
                        {humanize(log.module)}
                      </span>
                      <span className="text-[10px] text-fg-muted">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>

                    {(log.previous_state_json || log.new_state_json) && (
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : log.id)}
                        className="p-1.5 rounded-lg bg-card-muted hover:bg-line text-fg-secondary"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Plain language change summary */}
                {isExpanded && (
                  <div className="mt-3 p-4 rounded-xl bg-page border border-line text-xs grid grid-cols-1 md:grid-cols-2 gap-4">
                    {([
                      ['Previous details', stateSummary(log.previous_state_json)],
                      ['Updated details', stateSummary(log.new_state_json)],
                    ] as const).map(([heading, details]) => (
                      <div key={heading}>
                        <span className="text-[10px] font-bold text-fg-muted uppercase block mb-1">{heading}</span>
                        {details.length ? details.map(([label, value]) => (
                          <p key={label} className="p-2 rounded bg-card text-fg-secondary"><strong>{label}:</strong> {value}</p>
                        )) : <p className="p-2 rounded bg-card text-fg-secondary">No earlier details</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
