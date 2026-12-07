import React, { useMemo, useState } from 'react';
import {
  BarChart3, CheckCircle2, Radio, Search, ShieldAlert, Users
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useComplaintPreview } from '../complaintPreviewStore';
import { PREVIEW_ACTORS, PREVIEW_DEPARTMENTS, PREVIEW_WARDS } from '../previewData';
import { ComplaintDetailDrawer } from '../components/ComplaintDetailDrawer';

export const AdminMonitoringPreview: React.FC = () => {
  const {
    complaints,
    activeComplaintId,
    setActiveComplaintId,
    syncEvents,
    officialReviewCompletion,
  } = useComplaintPreview();

  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (wardFilter && c.ward_id !== wardFilter) return false;
      if (statusFilter && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.tracking_number.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.citizen_name ?? '').toLowerCase().includes(q) ||
        (c.assigned_engineer_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [complaints, search, wardFilter, statusFilter]);

  const detailComplaint = complaints.find((c) => c.id === detailId) ?? null;

  const total = complaints.length;
  const resolved = complaints.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED').length;
  const inFlight = complaints.filter((c) => c.status === 'ASSIGNED' || c.status === 'IN_PROGRESS').length;
  const resolutionPct = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const deptBreakdown = useMemo(() => {
    return PREVIEW_DEPARTMENTS.map((dept) => {
      const count = complaints.filter((c) => c.department_id === dept.id).length;
      return { dept, count };
    });
  }, [complaints]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-danger/30 bg-gradient-to-r from-card via-danger/10 to-card p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-danger">
            <span className="h-2 w-2 rounded-full bg-danger animate-pulse" />
            Screen 6 • Admin System Monitor ({PREVIEW_ACTORS.ADMIN.name})
          </div>
          <h1 className="mt-1 text-2xl font-black text-fg">Municipal-Wide Complaint Control Center</h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Global oversight across all wards, departments, role transitions, and cross-dashboard synchronization events.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-line bg-page/80 px-4 py-2 text-xs">
          <Users className="w-4 h-4 text-primary" />
          <span className="text-fg-secondary">5 Roles Synchronized on Canonical Records</span>
        </div>
      </div>

      {/* Global Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-line bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Total System Complaints</div>
          <div className="text-3xl font-black text-fg mt-1">{total}</div>
        </div>
        <div className="rounded-2xl border border-line bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Active Field Execution</div>
          <div className="text-3xl font-black text-primary mt-1">{inFlight}</div>
        </div>
        <div className="rounded-2xl border border-line bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Resolved / Closed</div>
          <div className="text-3xl font-black text-success mt-1">{resolved}</div>
        </div>
        <div className="rounded-2xl border border-line bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Resolution Rate</div>
          <div className="text-3xl font-black text-success mt-1">{resolutionPct}%</div>
        </div>
      </div>

      {/* Department Load + Live Cross-Dashboard Sync Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-line bg-card/90 p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-fg-muted flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" /> Department Complaint Distribution (Preview)
          </h3>
          <div className="space-y-3 text-xs">
            {deptBreakdown.map(({ dept, count }) => {
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              return (
                <div key={dept.id}>
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold text-fg">{dept.code} — {dept.name}</span>
                    <span className="font-mono text-primary font-bold">{count} ({pct}%)</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-page overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-info transition-all duration-500"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-card/90 p-5 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-fg-muted flex items-center gap-2">
            <Radio className="w-4 h-4 text-success animate-pulse" /> Cross-Dashboard Sync Event Stream
          </h3>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {syncEvents.map((evt) => (
              <div
                key={evt.id}
                className="rounded-xl border border-line bg-page/80 px-3 py-2 text-xs flex items-start justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono font-bold text-primary">{evt.tracking_number}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-card-muted text-fg-secondary">
                      {evt.actor_role}
                    </span>
                    <span className="text-[10px] text-fg-muted">→ {evt.to_status}</span>
                  </div>
                  <p className="text-fg-secondary">{evt.summary}</p>
                </div>
                <span className="text-[10px] text-fg-muted shrink-0 font-mono">
                  {new Date(evt.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Global Filter Bar */}
      <div className="rounded-2xl border border-line bg-card/90 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Global search across all wards, IDs, citizens & engineers..."
            className="w-full rounded-xl border border-line bg-page pl-10 pr-3 py-2 text-xs text-fg outline-none focus:border-danger"
          />
        </div>
        <select
          value={wardFilter}
          onChange={(e) => setWardFilter(e.target.value)}
          className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-fg outline-none focus:border-danger"
        >
          <option value="">All Wards</option>
          {PREVIEW_WARDS.map((w) => (
            <option key={w.id} value={w.id}>
              Ward #{w.ward_number}: {w.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-fg outline-none focus:border-danger"
        >
          <option value="">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="WORK_COMPLETED_PENDING_VERIFICATION">Pending Review</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {/* Global Complaint Ledger */}
      <div className="rounded-3xl border border-line bg-card/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-page text-fg-muted uppercase text-[10px] tracking-wider border-b border-line">
              <tr>
                <th className="p-4">Complaint ID</th>
                <th className="p-4">Title & Citizen</th>
                <th className="p-4">Ward & Dept</th>
                <th className="p-4">Assigned Engineer</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {filtered.map((c) => {
                const highlighted = c.id === activeComplaintId;
                return (
                  <tr
                    key={c.id}
                    className={`transition-colors hover:bg-card-muted/40 ${
                      highlighted ? 'bg-primary/5' : ''
                    }`}
                  >
                    <td className="p-4 font-mono font-bold text-danger whitespace-nowrap">
                      {c.tracking_number}
                    </td>
                    <td className="p-4 max-w-xs">
                      <div className="font-bold text-fg line-clamp-1">{c.title}</div>
                      <div className="text-[11px] text-fg-muted">
                        Reporter: {c.citizen_name || 'Citizen'}
                      </div>
                    </td>
                    <td className="p-4 text-fg-secondary">
                      <div className="font-bold text-primary">Ward #{c.ward_number ?? '—'}</div>
                      <div className="text-[11px] text-fg-muted">{c.department_name || 'Unassigned'}</div>
                    </td>
                    <td className="p-4 text-fg-secondary">
                      {c.assigned_engineer_name || 'Awaiting assignment'}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={c.status} type="complaint" size="sm" />
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveComplaintId(c.id);
                          setDetailId(c.id);
                        }}
                        className="rounded-xl border border-line bg-card-muted px-3 py-1.5 text-xs font-bold text-fg hover:border-danger transition-all"
                      >
                        Full Record
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Audit Detail Drawer */}
      <ComplaintDetailDrawer
        complaint={detailComplaint}
        viewerRole="ADMIN"
        onClose={() => setDetailId(null)}
        actionSlot={
          detailComplaint && detailComplaint.status === 'WORK_COMPLETED_PENDING_VERIFICATION' ? (
            <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 font-bold text-fg">
                <ShieldAlert className="w-4 h-4 text-danger" />
                Admin Override: Approve pending completion directly (audit-logged)
              </div>
              <button
                type="button"
                onClick={() =>
                  officialReviewCompletion(
                    detailComplaint.id,
                    'RESOLVED',
                    'Administrative sign-off completed.',
                    'ADMIN',
                  )
                }
                className="inline-flex items-center gap-1 rounded-xl bg-success px-4 py-2 font-extrabold text-primary-fg"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Admin Approve Resolution
              </button>
            </div>
          ) : null
        }
      />
    </div>
  );
};
