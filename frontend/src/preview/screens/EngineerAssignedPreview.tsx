import React, { useMemo, useState } from 'react';
import {
  ArrowRight, Camera, CheckCircle2, PauseCircle, PlayCircle,
  Search, Wrench
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useComplaintPreview } from '../complaintPreviewStore';
import { PREVIEW_ACTORS, PREVIEW_IMAGES } from '../previewData';
import { ComplaintDetailDrawer } from '../components/ComplaintDetailDrawer';

export const EngineerAssignedPreview: React.FC = () => {
  const {
    complaints,
    activeComplaintId,
    setActiveComplaintId,
    setActiveScreen,
    engineerAcceptAndStart,
    engineerSubmitCompletion,
    engineerHoldOrResume,
  } = useComplaintPreview();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [completionImageUrl, setCompletionImageUrl] = useState(PREVIEW_IMAGES.potholeAfter);
  const [holdReason, setHoldReason] = useState('');

  // Show assigned complaints & department technical queue
  const engineerQueue = useMemo(
    () =>
      complaints.filter(
        (c) =>
          c.assigned_engineer_id ||
          c.department_id === PREVIEW_ACTORS.ENGINEER.department_id,
      ),
    [complaints],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return engineerQueue.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.tracking_number.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.assigned_engineer_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [engineerQueue, search, statusFilter]);

  const detailComplaint = complaints.find((c) => c.id === detailId) ?? null;

  const assignedCount = engineerQueue.filter((c) => c.status === 'ASSIGNED' || c.status === 'REWORK').length;
  const inProgressCount = engineerQueue.filter((c) => c.status === 'IN_PROGRESS').length;
  const awaitingReviewCount = engineerQueue.filter(
    (c) => c.status === 'WORK_COMPLETED_PENDING_VERIFICATION',
  ).length;

  const handleCompletionFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompletionImageUrl(URL.createObjectURL(file));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-3xl border border-info/30 bg-gradient-to-r from-card via-info/10 to-card p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-info">
            <span className="h-2 w-2 rounded-full bg-info animate-pulse" />
            Screen 4 • Field Engineer Portal ({PREVIEW_ACTORS.ENGINEER.name})
          </div>
          <h1 className="mt-1 text-2xl font-black text-fg">Assigned Technical Complaints</h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Accept assignments from Nagar Sevak, transition work to <code className="text-primary">IN_PROGRESS</code>, and submit completion proof for verification.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveScreen('NAGAR_SEVAK_MANAGE')}
          className="inline-flex items-center gap-2 rounded-2xl border border-warning/40 bg-warning/15 px-4 py-2.5 text-xs font-extrabold text-warning hover:bg-warning/25"
        >
          Back to Nagar Sevak Review <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-info/30 bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">New / Rework Assignments</div>
          <div className="text-3xl font-black text-info mt-1">{assignedCount}</div>
        </div>
        <div className="rounded-2xl border border-primary/30 bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Active In Progress</div>
          <div className="text-3xl font-black text-primary mt-1">{inProgressCount}</div>
        </div>
        <div className="rounded-2xl border border-warning/30 bg-card/85 p-5">
          <div className="text-xs font-bold uppercase text-fg-muted">Submitted for Review</div>
          <div className="text-3xl font-black text-warning mt-1">{awaitingReviewCount}</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-line bg-card/90 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-fg-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assigned complaints by ID, title, or engineer..."
            className="w-full rounded-xl border border-line bg-page pl-10 pr-3 py-2 text-xs text-fg outline-none focus:border-info"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-fg outline-none focus:border-info"
        >
          <option value="">All Queue Statuses ({engineerQueue.length})</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="REWORK">Rework Required</option>
          <option value="WORK_COMPLETED_PENDING_VERIFICATION">Pending Review</option>
          <option value="RESOLVED">Resolved</option>
        </select>
      </div>

      {/* Engineer Work Table */}
      <div className="rounded-3xl border border-line bg-card/90 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-page text-fg-muted uppercase text-[10px] tracking-wider border-b border-line">
              <tr>
                <th className="p-4">Complaint ID</th>
                <th className="p-4">Technical Task & Location</th>
                <th className="p-4">Ward</th>
                <th className="p-4">Assigned Engineer</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Field Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {filtered.map((c) => {
                const canAccept = c.status === 'ASSIGNED' || c.status === 'REWORK';
                const isWorking = c.status === 'IN_PROGRESS' || c.status === 'ON_HOLD';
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
                      <div className="text-[11px] text-fg-muted line-clamp-1">{c.address}</div>
                    </td>
                    <td className="p-4 font-bold text-primary whitespace-nowrap">
                      Ward #{c.ward_number ?? '—'}
                    </td>
                    <td className="p-4 text-fg-secondary">
                      {c.assigned_engineer_name || 'Dept Queue'}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={c.status} type="complaint" size="sm" />
                    </td>
                    <td className="p-4 text-right whitespace-nowrap space-x-2">
                      {canAccept && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveComplaintId(c.id);
                            engineerAcceptAndStart(c.id);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 text-xs font-extrabold text-primary-fg hover:bg-primary-hover shadow-sm"
                        >
                          <PlayCircle className="w-3.5 h-3.5" /> Accept & Start
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setActiveComplaintId(c.id);
                          setDetailId(c.id);
                          setCompletionNotes(
                            c.resolution_notes ||
                              'Completed 80mm hot-mix bituminous compaction, leveled surface, and cleared debris.',
                          );
                        }}
                        className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                          isWorking
                            ? 'border-info/50 bg-info/15 text-info hover:bg-info hover:text-primary-fg'
                            : 'border-line bg-card-muted text-fg hover:border-info'
                        }`}
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        {isWorking ? 'Update / Complete' : 'Details'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Engineer Action Drawer */}
      <ComplaintDetailDrawer
        complaint={detailComplaint}
        viewerRole="ENGINEER"
        onClose={() => setDetailId(null)}
        actionSlot={
          detailComplaint ? (
            <div className="space-y-4">
              {(detailComplaint.status === 'ASSIGNED' || detailComplaint.status === 'REWORK') && (
                <div className="rounded-2xl border border-primary/40 bg-primary/10 p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-extrabold text-fg">
                      Accept Assignment & Begin On-Site Work
                    </div>
                    <p className="text-xs text-fg-secondary">
                      Step 6: Transitions complaint to <code className="text-primary font-bold">IN_PROGRESS</code> across all 5 dashboards.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineerAcceptAndStart(detailComplaint.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-xs font-extrabold text-primary-fg hover:bg-primary-hover shadow-glow-cyan"
                  >
                    <PlayCircle className="w-4 h-4" /> Accept & Mark IN_PROGRESS
                  </button>
                </div>
              )}

              {(detailComplaint.status === 'IN_PROGRESS' || detailComplaint.status === 'ON_HOLD') && (
                <div className="rounded-2xl border border-info/40 bg-info/10 p-5 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-fg flex items-center gap-2">
                      <Wrench className="w-4 h-4 text-info" />
                      Field Remediation & Completion Proof Upload
                    </h3>
                    {detailComplaint.status === 'ON_HOLD' ? (
                      <button
                        type="button"
                        onClick={() =>
                          engineerHoldOrResume(
                            detailComplaint.id,
                            'IN_PROGRESS',
                            'Materials arrived on site; work resumed.',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-1.5 font-bold text-primary-fg"
                      >
                        <PlayCircle className="w-3.5 h-3.5" /> Resume Work
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={holdReason}
                          onChange={(e) => setHoldReason(e.target.value)}
                          placeholder="Optional hold reason..."
                          className="rounded-xl border border-line bg-card px-2.5 py-1.5 text-fg outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            engineerHoldOrResume(
                              detailComplaint.id,
                              'ON_HOLD',
                              holdReason || 'Awaiting asphalt roller delivery.',
                            );
                            setHoldReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-warning/40 bg-warning/15 px-3 py-1.5 font-bold text-warning"
                        >
                          <PauseCircle className="w-3.5 h-3.5" /> Put On Hold
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block font-bold text-fg-secondary">
                        Technical Remediation Report *
                      </label>
                      <textarea
                        rows={4}
                        value={completionNotes}
                        onChange={(e) => setCompletionNotes(e.target.value)}
                        placeholder="Describe materials, dimensions repaired, and safety check..."
                        className="w-full rounded-xl border border-line bg-card px-3 py-2 text-fg outline-none focus:border-info"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="font-bold text-fg-secondary">After-Repair Photo Proof</label>
                        <label className="inline-flex items-center gap-1 text-info font-bold cursor-pointer hover:underline">
                          <Camera className="w-3.5 h-3.5" /> Replace Photo
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleCompletionFile}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <img
                        src={completionImageUrl}
                        alt="Completion preview"
                        className="w-full h-28 object-cover rounded-xl border border-line bg-card"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!completionNotes.trim()) return;
                        engineerSubmitCompletion(
                          detailComplaint.id,
                          completionNotes,
                          completionImageUrl,
                          false,
                        );
                      }}
                      className="rounded-xl border border-line bg-card px-4 py-2 font-bold text-fg hover:bg-card-muted"
                    >
                      Log Progress Update Only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!completionNotes.trim()) return;
                        engineerSubmitCompletion(
                          detailComplaint.id,
                          completionNotes,
                          completionImageUrl,
                          true,
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-success px-5 py-2 font-extrabold text-primary-fg hover:bg-success/90 shadow-md"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Submit Completion for Nagar Sevak Review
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
