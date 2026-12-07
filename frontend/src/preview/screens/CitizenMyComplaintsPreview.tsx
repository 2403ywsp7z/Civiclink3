import React, { useMemo, useState } from 'react';
import {
  CheckCircle2, Clock, PlusCircle, RefreshCw, RotateCcw, Search, Star
} from 'lucide-react';
import type { Complaint } from '../../types';
import { ComplaintCard } from '../../components/complaints/ComplaintCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useComplaintPreview } from '../complaintPreviewStore';
import { PREVIEW_ACTORS } from '../previewData';
import { ComplaintDetailDrawer } from '../components/ComplaintDetailDrawer';

export const CitizenMyComplaintsPreview: React.FC = () => {
  const {
    complaints,
    activeComplaintId,
    setActiveComplaintId,
    setActiveScreen,
    citizenRateAndClose,
    citizenReopenComplaint,
  } = useComplaintPreview();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [ratingTarget, setRatingTarget] = useState<Complaint | null>(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [reopenReason, setReopenReason] = useState('');

  const myComplaints = useMemo(
    () => complaints.filter((c) => c.citizen_id === PREVIEW_ACTORS.CITIZEN.id),
    [complaints],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myComplaints.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.tracking_number.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.address ?? '').toLowerCase().includes(q)
      );
    });
  }, [myComplaints, search, statusFilter]);

  const detailComplaint = complaints.find((c) => c.id === detailId) ?? null;

  const totalCount = myComplaints.length;
  const activeCount = myComplaints.filter(
    (c) => c.status !== 'CLOSED' && c.status !== 'REJECTED' && c.status !== 'RESOLVED',
  ).length;
  const resolvedCount = myComplaints.filter(
    (c) => c.status === 'RESOLVED' || c.status === 'CLOSED',
  ).length;

  const handleConfirmRating = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingTarget) return;
    citizenRateAndClose(ratingTarget.id, ratingValue, ratingFeedback);
    setRatingTarget(null);
    setRatingFeedback('');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="rounded-3xl border border-success/25 bg-gradient-to-r from-card via-success/10 to-card p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-success">
            <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
            Screen 2 • Citizen Tracking Portal ({PREVIEW_ACTORS.CITIZEN.name})
          </div>
          <h1 className="mt-1 text-2xl font-black text-fg">My Submitted Complaints</h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Track every transition made by Nagar Sevak, Engineer & Officer in real time, then rate and close resolved complaints.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveScreen('CITIZEN_SUBMIT')}
          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-xs font-extrabold text-primary-fg shadow-glow-cyan hover:bg-primary-hover"
        >
          <PlusCircle className="w-4 h-4" /> Report New Issue
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-line bg-card/85 p-5 flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase text-fg-muted">My Total</span>
            <div className="text-3xl font-black text-fg mt-1">{totalCount}</div>
          </div>
          <Clock className="w-8 h-8 text-primary opacity-80" />
        </div>
        <div className="rounded-2xl border border-line bg-card/85 p-5 flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase text-fg-muted">In Active Pipeline</span>
            <div className="text-3xl font-black text-info mt-1">{activeCount}</div>
          </div>
          <RefreshCw className="w-8 h-8 text-info opacity-80" />
        </div>
        <div className="rounded-2xl border border-line bg-card/85 p-5 flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase text-fg-muted">Resolved / Closed</span>
            <div className="text-3xl font-black text-success mt-1">{resolvedCount}</div>
          </div>
          <CheckCircle2 className="w-8 h-8 text-success opacity-80" />
        </div>
      </div>

      {/* Search & Filter */}
      <div className="rounded-2xl border border-line bg-card/90 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID (CIV-2026-...), title, or street..."
            className="w-full rounded-xl border border-line bg-page pl-10 pr-3 py-2 text-xs text-fg outline-none focus:border-primary"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-fg outline-none focus:border-primary"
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

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((c) => {
          const isSyncedHighlight = c.id === activeComplaintId;
          return (
            <div
              key={c.id}
              className={`rounded-2xl transition-all ${
                isSyncedHighlight ? 'ring-2 ring-primary/60 shadow-glow-cyan' : ''
              }`}
            >
              <ComplaintCard
                complaint={c}
                onViewDetail={(item) => {
                  setActiveComplaintId(item.id);
                  setDetailId(item.id);
                }}
                onRate={(item) => {
                  setActiveComplaintId(item.id);
                  setRatingTarget(item);
                  setRatingValue(5);
                }}
              />
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-3xl border border-line bg-card/70 p-10 text-center text-sm text-fg-muted">
          No citizen complaints match your search/filter.
        </div>
      )}

      {/* Detail Drawer with Reopen/Rate Action */}
      <ComplaintDetailDrawer
        complaint={detailComplaint}
        viewerRole="CITIZEN"
        onClose={() => setDetailId(null)}
        actionSlot={
          detailComplaint && detailComplaint.status === 'RESOLVED' ? (
            <div className="rounded-2xl border border-success/40 bg-success/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-extrabold uppercase text-success">
                    Work Verified & Marked Resolved
                  </div>
                  <p className="text-xs text-fg-secondary mt-0.5">
                    Inspect the completion photo below, then confirm closure or reopen if the issue persists.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDetailId(null);
                    setRatingTarget(detailComplaint);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-success px-4 py-2 text-xs font-extrabold text-primary-fg hover:bg-success/90"
                >
                  <Star className="w-3.5 h-3.5 fill-current" /> Rate & Close Complaint
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-success/20">
                <input
                  type="text"
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="Optional reason if work is incomplete..."
                  className="flex-1 min-w-[200px] rounded-xl border border-line bg-card px-3 py-1.5 text-xs text-fg outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!reopenReason.trim()) return;
                    citizenReopenComplaint(detailComplaint.id, reopenReason);
                    setReopenReason('');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-warning/40 bg-warning/15 px-3 py-1.5 text-xs font-bold text-warning"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reopen
                </button>
              </div>
            </div>
          ) : null
        }
      />

      {/* Rating Modal */}
      {ratingTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <form
            onSubmit={handleConfirmRating}
            className="w-full max-w-md rounded-3xl border border-success/40 bg-card p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold text-primary">{ratingTarget.tracking_number}</span>
              <StatusBadge status={ratingTarget.status} type="complaint" />
            </div>
            <h3 className="text-lg font-extrabold text-fg">Rate Resolution & Close</h3>
            <p className="text-xs text-fg-secondary">
              Confirm whether "{ratingTarget.title}" was fixed satisfactorily.
            </p>
            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRatingValue(s)}
                  className="p-1 hover:scale-125 transition-transform"
                >
                  <Star className={`w-7 h-7 ${s <= ratingValue ? 'fill-warning text-warning' : 'text-fg-muted'}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={ratingFeedback}
              onChange={(e) => setRatingFeedback(e.target.value)}
              placeholder="Feedback on repair quality & speed..."
              className="w-full rounded-xl border border-line bg-page px-3 py-2 text-xs text-fg outline-none focus:border-success"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRatingTarget(null)}
                className="rounded-xl bg-card-muted px-4 py-2 text-xs font-bold text-fg-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-success px-5 py-2 text-xs font-extrabold text-primary-fg hover:bg-success/90"
              >
                Confirm & Close
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
