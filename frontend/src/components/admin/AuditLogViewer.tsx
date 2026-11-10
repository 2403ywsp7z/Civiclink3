import React, { useState, useEffect } from 'react';
import { AuditLogItem } from '../../types';
import { api } from '../../services/api';
import { LoadErrorBanner } from '../common/LoadErrorBanner';
import { StatusBadge } from '../common/StatusBadge';
import {
  ShieldAlert, Clock, User, FileText, Search, RefreshCw, ChevronDown, ChevronUp
} from 'lucide-react';

export const AuditLogViewer: React.FC = () => {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [moduleFilter, setModuleFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchLogs = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getAuditLogs({
        module: moduleFilter || undefined,
        action: search || undefined,
      });
      setLogs(data);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [moduleFilter]);

  return (
    <div className="p-6 rounded-3xl bg-slate-900/90 border border-cyan-500/30 shadow-2xl space-y-6">
      <LoadErrorBanner message={loadError} onRetry={() => fetchLogs()} />
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Immutable Governance Audit Trail
            </h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Every administrative mutation, role elevation, and project status update is logged with forensic checksums.
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs outline-none focus:border-cyan-400"
          >
            <option value="">All Modules</option>
            <option value="complaints">Complaints</option>
            <option value="projects">Projects</option>
            <option value="users">Users & Roles</option>
            <option value="auth">Authentication</option>
            <option value="reels">Reels</option>
            <option value="cleaning">Cleaning</option>
          </select>

          <button
            onClick={fetchLogs}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Logs Table / Feed */}
      <div className="divide-y divide-slate-800/60 max-h-[600px] overflow-y-auto pr-1">
        {logs.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No audit records matching criteria.
          </div>
        ) : (
          logs.map((log) => {
            const isExpanded = expandedId === log.id;
            return (
              <div key={log.id} className="py-3.5 hover:bg-slate-800/30 px-3 rounded-xl transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 font-bold text-xs">
                      {(log.actor_name || '?').charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-white">{log.actor_name || 'Unknown actor'}</span>
                        <StatusBadge status={log.actor_role} type="role" size="sm" />
                      </div>
                      <span className="text-[11px] text-cyan-400 font-mono font-bold">
                        {log.action}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <span className="text-[10px] text-slate-400 font-mono block">
                        Module: {log.module.toUpperCase()}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>

                    {(log.previous_state_json || log.new_state_json) && (
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : log.id)}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* State Diff Preview */}
                {isExpanded && (
                  <div className="mt-3 p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <span className="text-[10px] font-bold text-rose-400 uppercase block mb-1">
                        Previous State:
                      </span>
                      <pre className="p-2 rounded bg-slate-900 text-slate-300 font-mono text-[11px] overflow-x-auto">
                        {log.previous_state_json || 'None (Initial Creation)'}
                      </pre>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-emerald-400 uppercase block mb-1">
                        New State:
                      </span>
                      <pre className="p-2 rounded bg-slate-900 text-slate-300 font-mono text-[11px] overflow-x-auto">
                        {log.new_state_json || 'No Data'}
                      </pre>
                    </div>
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
