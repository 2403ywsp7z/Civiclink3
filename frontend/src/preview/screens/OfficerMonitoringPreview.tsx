import React, { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, CheckCircle2, Clock, RotateCcw,
  Search, ShieldAlert
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useComplaintPreview } from '../complaintPreviewStore';
import { PREVIEW_ACTORS, PREVIEW_DEPARTMENTS } from '../previewData';
import { ComplaintDetailDrawer } from '../components/ComplaintDetailDrawer';

export const OfficerMonitoringPreview: React.FC = () => {
  const {
    complaints,
    activeComplaintId,
    setActiveComplaintId,
    officialReviewCompletion,
  } = useComplaintPreview();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [officerNotes, setOfficerNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (deptFilter && c.department_id !== deptFilter) return false;
      if (!q) return true;
      return (
        c.tracking_number.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.assigned_engineer_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [complaints, search, statusFilter, deptFilter]);

  const detailComplaint = complaints.find((c) => c.id === detailId) ?? null;

  const openComplaints = complaints.filter((c) => c.status !== 'CLOSED' && c.status !== 'REJECTED').length;
  const resolvedCount = complaints.filter(
    (c) => c.status === 'RESOLVED' || c.status === 'CLOSED',
  ).length;
  const pendingVerification = complaints.filter(
    (c) => c.status === 'WORK_COMPLETED_PENDING_VERIFICATION',
  ).length;
  const highPriorityCount = complaints.filter(
    (c) => (c.priority === 'HIGH' || c.priority === 'CRITICAL') && c.status !== 'CLOSED',
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-info/30 bg-gradient-to-r from-card via-info/15 to-card p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-info">
            <span className="h-2 w-2 rounded-full bg-info animate-pulse" />
            Screen 5 • Government Officer Monitoring ({PREVIEW_ACTORS.OFFICER.name})
          </div>
          <h1 className="mt-1 text-2xl font-black text-fg">Department & SLA Resolution Monitor</h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Monitor complaint progression, evidence authenticity scores, SLA deadlines, and co-verify field completions.
          </p>
        </div>
        <div className="rounded-2xl border border-info/30 bg-page/80 px-4 py-2.5 text-xs">
          <div className="text-fg-muted text-[10px] font-bold uppercase">Jurisdiction</div>
          <div className="font-bold text-fg">Zone B • Public Works & Allied Depts</div>
        </div>
      </div>

      {/* Monitoring KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-line bg-card/85 p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-fg-muted">
            <span>Active Queue</span>
            <Activity className="w-4 h-4 text-info" />
          </div>
          <div className="text-3xl font-black text-fg mt-1">{openComplaints}</div>
        </div>

        <div className="rounded-2xl border border-line bg-card/85 p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-fg-muted">
            <span>High / Critical</span>
            <AlertTriangle className="w-4 h-4 text-warning" />
          </div>
          <div className="text-3xl font-black text-warning mt-1">{highPriorityCount}</div>
        </div>

        <div className="rounded-2xl border border-line bg-card/85 p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-fg-muted">
            <span>Awaiting Sign-Off</span>
            <Clock className="w-4 h-4 text-primary" />
          </div>
          <div className="text-3xl font-black text-primary mt-1">{pendingVerification}</div>
        </div>

        <div className="rounded-2xl border border-line bg-card/85 p-5">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-fg-muted">
            <span>Resolved / Closed</span>
            <CheckCircle2 className="w-4 h-4 text-success" />
          </div>
          <div className="text-3xl font-black text-success mt-1">{resolvedCount}</div>
        </div>
      </div>

      {/* Search & Multi-Filter */}
      <div className="rounded-2xl border border-line bg-card/90 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by complaint ID, title, or assigned engineer..."
            className="w-full rounded-xl border border-line bg-page pl-10 pr-3 py-2 text-xs text-fg outline-none focus:border-info"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-fg outline-none focus:border-info"
        >
          <option value="">All Departments</option>
          {PREVIEW_DEPARTMENTS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.code} — {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-fg outline-none focus:border-info"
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

      {/* Monitoring Table */}
      <div className="rounded-3xl border border-line bg-card/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-page text-fg-muted uppercase text-[10px] tracking-wider border-b border-line">
              <tr>
                <th className="p-4">Complaint ID</th>
                <th className="p-4">Subject & Ward</th>
                <th className="p-4">Department</th>
                <th className="p-4">Evidence Check</th>
                <th className="p-4">Engineer</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Monitor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {filtered.map((c) => {
                const ev = c.evidence?.[0];
                const highlighted = c.id === activeComplaintId;
                return (
                  <tr
                    key={c.id}
                    className={`transition-colors hover:bg-card-muted/40 ${
                      highlighted ? 'bg-primary/5' : ''
                    }`}
                  >
                    <td className="p-4 font-mono font-bold text-info whitespace-nowrap">
                      {c.tracking_number}
                    </td>
                    <td className="p-4 max-w-xs">
                      <div className="font-bold text-fg line-clamp-1">{c.title}</div>
                      <div className="text-[11px] text-fg-muted">
                        Ward #{c.ward_number ?? '—'} • Priority: {c.priority}
                      </div>
                    </td>
                    <td className="p-4 text-fg-secondary">{c.department_name || 'Pending'}</td>
                    <td className="p-4">
                      <StatusBadge
                        status={ev?.verification_status || 'UNVERIFIED'}
                        type="verification"
                        size="sm"
                      />
                    </td>
                    <td className="p-4 text-fg-secondary">
                      {c.assigned_engineer_name || 'Unassigned'}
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
                          setOfficerNotes('');
                        }}
                        className="rounded-xl border border-info/40 bg-info/15 px-3 py-1.5 text-xs font-bold text-info hover:bg-info hover:text-primary-fg transition-all"
                      >
                        Inspect SLA
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Officer Detail & Co-Verification Drawer */}
      <ComplaintDetailDrawer
        complaint={detailComplaint}
        viewerRole="OFFICER"
        onClose={() => setDetailId(null)}
        actionSlot={
          detailComplaint && detailComplaint.status === 'WORK_COMPLETED_PENDING_VERIFICATION' ? (
            <div className="rounded-2xl border border-info/40 bg-info/10 p-4 space-y-3 text-xs">
              <div className="font-bold text-fg flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-info" />
                Officer Quality Audit & Sign-Off
              </div>
              <input
                type="text"
                value={officerNotes}
                onChange={(e) => setOfficerNotes(e.target.value)}
                placeholder="Officer oversight note..."
                className="w-full rounded-xl border border-line bg-card px-3 py-2 text-fg outline-none focus:border-info"
              />
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    officialReviewCompletion(
                      detailComplaint.id,
                      'REWORK',
                      officerNotes || 'Officer requested additional site inspection.',
                      'OFFICER',
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-danger/40 bg-danger/15 px-3.5 py-2 font-bold text-danger"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Escalate Rework
                </button>
                <button
                  type="button"
                  onClick={() =>
                    officialReviewCompletion(
                      detailComplaint.id,
                      'RESOLVED',
                      officerNotes || 'Co-verified by Government Officer. SLA compliant.',
                      'OFFICER',
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-success px-4 py-2 font-extrabold text-primary-fg"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Co-Verify & Resolve
                </button>
              </div>
            </div>
          ) : null
        }
      />
    </div>
  );
};
