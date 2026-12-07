import React, { useMemo, useState } from 'react';
import {
  ArrowRight, Building2, CheckCircle2, ClipboardCheck, RotateCcw,
  Search, ShieldCheck, UserPlus, XCircle
} from 'lucide-react';
import type { ComplaintPriority } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useComplaintPreview } from '../complaintPreviewStore';
import { PREVIEW_ACTORS, PREVIEW_ENGINEERS } from '../previewData';
import { ComplaintDetailDrawer } from '../components/ComplaintDetailDrawer';

export const NagarSevakManagementPreview: React.FC = () => {
  const {
    complaints,
    activeComplaintId,
    setActiveComplaintId,
    setActiveScreen,
    verifyAndAssignComplaint,
    rejectComplaint,
    officialReviewCompletion,
  } = useComplaintPreview();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [selectedEngineerId, setSelectedEngineerId] = useState(PREVIEW_ENGINEERS[0].id);
  const [assignPriority, setAssignPriority] = useState<ComplaintPriority>('HIGH');
  const [assignRemarks, setAssignRemarks] = useState('');
  const [reviewRemarks, setReviewRemarks] = useState('');

  // Ward 12 scoped complaints
  const wardComplaints = useMemo(
    () => complaints.filter((c) => c.ward_id === PREVIEW_ACTORS.NAGAR_SEVAK.ward_id),
    [complaints],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wardComplaints.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.tracking_number.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.citizen_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [wardComplaints, search, statusFilter]);

  const detailComplaint = complaints.find((c) => c.id === detailId) ?? null;

  const awaitingTriage = wardComplaints.filter(
    (c) => c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW' || c.status === 'REOPENED',
  ).length;
  const pendingVerification = wardComplaints.filter(
    (c) => c.status === 'WORK_COMPLETED_PENDING_VERIFICATION',
  ).length;
  const activeExecution = wardComplaints.filter(
    (c) => c.status === 'ASSIGNED' || c.status === 'IN_PROGRESS',
  ).length;

  const openComplaint = (id: string, defaultPriority: ComplaintPriority) => {
    setActiveComplaintId(id);
    setDetailId(id);
    setAssignPriority(defaultPriority);
    setAssignRemarks('');
    setReviewRemarks('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-warning/30 bg-gradient-to-r from-card via-warning/10 to-card p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-warning">
            <span className="h-2 w-2 rounded-full bg-warning animate-pulse" />
            Screen 3 • Nagar Sevak Dashboard ({PREVIEW_ACTORS.NAGAR_SEVAK.name} • Ward #12)
          </div>
          <h1 className="mt-1 text-2xl font-black text-fg">Ward Complaint Triage & Verification</h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Verify incoming citizen complaints, assign field engineers, and inspect completed work before final approval.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveScreen('ENGINEER_ASSIGNED')}
          className="inline-flex items-center gap-2 rounded-2xl border border-info/40 bg-info/15 px-4 py-2.5 text-xs font-extrabold text-info hover:bg-info/25"
        >
          Go to Engineer Queue <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Ward KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-warning/30 bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Awaiting Verification / Assignment</div>
          <div className="text-3xl font-black text-warning mt-1">{awaitingTriage}</div>
        </div>
        <div className="rounded-2xl border border-info/30 bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Assigned / In Field Execution</div>
          <div className="text-3xl font-black text-info mt-1">{activeExecution}</div>
        </div>
        <div className="rounded-2xl border border-primary/30 bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Pending Completion Review</div>
          <div className="text-3xl font-black text-primary mt-1">{pendingVerification}</div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-line bg-card/90 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter Ward 12 complaints by ID, title, or citizen..."
            className="w-full rounded-xl border border-line bg-page pl-10 pr-3 py-2 text-xs text-fg outline-none focus:border-warning"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-fg outline-none focus:border-warning"
        >
          <option value="">All Ward Statuses ({wardComplaints.length})</option>
          <option value="SUBMITTED">Submitted (Needs Triage)</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="WORK_COMPLETED_PENDING_VERIFICATION">Pending Completion Review</option>
          <option value="RESOLVED">Resolved</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {/* Worklist Table */}
      <div className="rounded-3xl border border-line bg-card/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-page text-fg-muted uppercase text-[10px] tracking-wider border-b border-line">
              <tr>
                <th className="p-4">Complaint ID</th>
                <th className="p-4">Issue & Location</th>
                <th className="p-4">Priority</th>
                <th className="p-4">Assigned Engineer</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Ward Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {filtered.map((c) => {
                const needsAssign =
                  c.status === 'SUBMITTED' || c.status === 'UNDER_REVIEW' || c.status === 'REOPENED';
                const needsReview = c.status === 'WORK_COMPLETED_PENDING_VERIFICATION';
                const highlighted = c.id === activeComplaintId;
                return (
                  <tr
                    key={c.id}
                    className={`transition-colors hover:bg-card-muted/40 ${
                      highlighted ? 'bg-primary/5' : ''
                    }`}
                  >
                    <td className="p-4 font-mono font-bold text-primary whitespace-nowrap">
                      {c.tracking_number}
                    </td>
                    <td className="p-4 max-w-xs">
                      <div className="font-bold text-fg line-clamp-1">{c.title}</div>
                      <div className="text-[11px] text-fg-muted line-clamp-1">{c.address}</div>
                    </td>
                    <td className="p-4 font-bold text-fg-secondary">{c.priority}</td>
                    <td className="p-4">
                      {c.assigned_engineer_name ? (
                        <span className="font-semibold text-fg">{c.assigned_engineer_name}</span>
                      ) : (
                        <span className="text-warning font-semibold">Unassigned</span>
                      )}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={c.status} type="complaint" size="sm" />
                    </td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openComplaint(c.id, c.priority)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition-all ${
                          needsAssign
                            ? 'border-warning/50 bg-warning/15 text-warning hover:bg-warning hover:text-primary-fg'
                            : needsReview
                            ? 'border-success/50 bg-success/15 text-success hover:bg-success hover:text-primary-fg'
                            : 'border-line bg-card-muted text-fg hover:border-primary'
                        }`}
                      >
                        {needsAssign ? (
                          <>
                            <UserPlus className="w-3.5 h-3.5" /> Verify & Assign
                          </>
                        ) : needsReview ? (
                          <>
                            <ClipboardCheck className="w-3.5 h-3.5" /> Review Work
                          </>
                        ) : (
                          'Inspect'
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Nagar Sevak Detail & Assignment / Review Drawer */}
      <ComplaintDetailDrawer
        complaint={detailComplaint}
        viewerRole="NAGAR_SEVAK"
        onClose={() => setDetailId(null)}
        actionSlot={
          detailComplaint ? (
            <div className="space-y-4">
              {/* Case A: Verify & Assign Engineer */}
              {(detailComplaint.status === 'SUBMITTED' ||
                detailComplaint.status === 'UNDER_REVIEW' ||
                detailComplaint.status === 'REOPENED') && (
                <div className="rounded-2xl border border-warning/40 bg-warning/10 p-5 space-y-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-fg flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-warning" />
                      Verify Ward Grievance & Assign Field Engineer
                    </h3>
                    <span className="text-[11px] text-warning font-bold">
                      Step 4 of Scenario
                    </span>
                  </div>

                  {/* Engineer Roster Picker */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {PREVIEW_ENGINEERS.map((eng) => {
                      const picked = selectedEngineerId === eng.id;
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() => setSelectedEngineerId(eng.id)}
                          className={`rounded-xl border p-3 text-left transition-all ${
                            picked
                              ? 'border-warning bg-card shadow-md ring-2 ring-warning/40'
                              : 'border-line bg-page/70 hover:bg-card'
                          }`}
                        >
                          <div className="font-bold text-fg">{eng.name}</div>
                          <div className="text-[11px] text-fg-muted">{eng.designation}</div>
                          <div className="mt-1.5 text-[10px] text-primary font-semibold">
                            {eng.specialty}
                          </div>
                          <div className="mt-1 text-[10px] text-fg-muted">
                            Active queue: {eng.active_tasks} task(s)
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-fg-secondary mb-1">Confirm Priority</label>
                      <select
                        value={assignPriority}
                        onChange={(e) => setAssignPriority(e.target.value as ComplaintPriority)}
                        className="w-full rounded-xl border border-line bg-card px-3 py-2 text-fg outline-none"
                      >
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-bold text-fg-secondary mb-1">Dispatch Remarks</label>
                      <input
                        type="text"
                        value={assignRemarks}
                        onChange={(e) => setAssignRemarks(e.target.value)}
                        placeholder="e.g. Verified pothole hazard. Dispatch bituminous repair crew within 24h."
                        className="w-full rounded-xl border border-line bg-card px-3 py-2 text-fg outline-none focus:border-warning"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        rejectComplaint(
                          detailComplaint.id,
                          assignRemarks || 'Rejected after ward verification.',
                          'NAGAR_SEVAK',
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-danger/40 bg-danger/15 px-3.5 py-2 font-bold text-danger hover:bg-danger/25"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        verifyAndAssignComplaint(
                          detailComplaint.id,
                          selectedEngineerId,
                          assignRemarks,
                          assignPriority,
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-warning px-5 py-2.5 font-extrabold text-primary-fg hover:bg-warning/90 shadow-md"
                    >
                      <Building2 className="w-4 h-4" /> Verify & Assign Engineer
                    </button>
                  </div>
                </div>
              )}

              {/* Case B: Review Engineer's Completed Work */}
              {detailComplaint.status === 'WORK_COMPLETED_PENDING_VERIFICATION' && (
                <div className="rounded-2xl border border-success/40 bg-success/10 p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-extrabold text-fg flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-success" />
                    Review Completed Work & Finalize Resolution
                  </h3>
                  <p className="text-fg-secondary">
                    Engineer submitted completion notes: <strong>"{detailComplaint.resolution_notes}"</strong>
                  </p>
                  <input
                    type="text"
                    value={reviewRemarks}
                    onChange={(e) => setReviewRemarks(e.target.value)}
                    placeholder="Verification remarks (e.g. Inspected resurfaced patch on site; approved)."
                    className="w-full rounded-xl border border-line bg-card px-3 py-2 text-fg outline-none focus:border-success"
                  />
                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        officialReviewCompletion(
                          detailComplaint.id,
                          'REWORK',
                          reviewRemarks || 'Patch compaction insufficient; rework requested.',
                          'NAGAR_SEVAK',
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-danger/40 bg-danger/15 px-4 py-2 font-bold text-danger"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Send Back for Rework
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        officialReviewCompletion(
                          detailComplaint.id,
                          'RESOLVED',
                          reviewRemarks || 'Completion verified by Nagar Sevak. Marked Resolved.',
                          'NAGAR_SEVAK',
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-success px-5 py-2 font-extrabold text-primary-fg hover:bg-success/90"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve & Mark Resolved
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null
        }
      />
    </div>
  );
};
