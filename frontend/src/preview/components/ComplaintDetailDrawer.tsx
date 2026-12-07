import React, { useState } from 'react';
import {
  CalendarClock, CheckCircle, MapPin, MessageSquare, Send, ShieldCheck,
  UserCheck, Wrench, X, Lock
} from 'lucide-react';
import type { Complaint, Role } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import { ComplaintLocationPicker } from '../../components/maps/ComplaintLocationPicker';
import { useComplaintPreview } from '../complaintPreviewStore';

interface ComplaintDetailDrawerProps {
  complaint: Complaint | null;
  viewerRole: Role;
  onClose: () => void;
  actionSlot?: React.ReactNode;
}

export const ComplaintDetailDrawer: React.FC<ComplaintDetailDrawerProps> = ({
  complaint,
  viewerRole,
  onClose,
  actionSlot,
}) => {
  const { addComment } = useComplaintPreview();
  const [commentText, setCommentText] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  if (!complaint) return null;

  const visibleComments = (complaint.comments ?? []).filter(
    (cm) => viewerRole !== 'CITIZEN' || !cm.is_internal,
  );

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(complaint.id, viewerRole, commentText, isInternal);
    setCommentText('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Complaint details ${complaint.tracking_number}`}
    >
      <div className="w-full max-w-4xl rounded-3xl border border-primary/30 bg-card shadow-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-8 relative space-y-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close complaint details"
          className="absolute top-5 right-5 rounded-xl p-2 text-fg-muted hover:bg-card-muted hover:text-fg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Badges */}
        <div className="flex flex-wrap items-center gap-2.5 pr-10">
          <span className="font-mono text-xs font-extrabold text-primary bg-primary/15 px-3 py-1 rounded-lg border border-primary/40">
            {complaint.tracking_number}
          </span>
          <StatusBadge status={complaint.status} type="complaint" size="md" />
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-card-muted text-fg-secondary border border-line">
            Priority: {complaint.priority}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-warning/15 text-warning border border-warning/30">
            PREVIEW RECORD
          </span>
        </div>

        {/* Title & Description */}
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-fg">{complaint.title}</h2>
          <p className="text-sm text-fg-secondary mt-2 leading-relaxed">{complaint.description}</p>
        </div>

        {/* Assignment & SLA Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-2xl bg-page border border-line p-3.5">
            <span className="text-[10px] font-bold uppercase text-fg-muted block">Ward & Department</span>
            <div className="font-bold text-fg mt-1">
              Ward #{complaint.ward_number ?? '—'}
            </div>
            <div className="text-[11px] text-fg-secondary truncate">
              {complaint.department_name || 'Pending triage'}
            </div>
          </div>

          <div className="rounded-2xl bg-page border border-line p-3.5">
            <span className="text-[10px] font-bold uppercase text-fg-muted flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-info" /> Supervising Officer
            </span>
            <div className="font-bold text-fg mt-1">
              {complaint.assigned_officer_name || 'Department Queue'}
            </div>
            <div className="text-[11px] text-fg-muted">Monitoring SLA & compliance</div>
          </div>

          <div className="rounded-2xl bg-page border border-line p-3.5">
            <span className="text-[10px] font-bold uppercase text-fg-muted flex items-center gap-1">
              <Wrench className="w-3 h-3 text-primary" /> Assigned Engineer
            </span>
            <div className="font-bold text-fg mt-1">
              {complaint.assigned_engineer_name || 'Awaiting Assignment'}
            </div>
            <div className="text-[11px] text-fg-muted">
              {complaint.assigned_engineer_name ? 'Field execution owner' : 'Pending Nagar Sevak'}
            </div>
          </div>

          <div className="rounded-2xl bg-page border border-line p-3.5">
            <span className="text-[10px] font-bold uppercase text-fg-muted flex items-center gap-1">
              <CalendarClock className="w-3 h-3 text-warning" /> Target SLA
            </span>
            <div className="font-bold text-fg mt-1">
              {complaint.sla_deadline
                ? new Date(complaint.sla_deadline).toLocaleString([], {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'Not set'}
            </div>
            <div className="text-[11px] text-fg-muted">
              Created {new Date(complaint.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>

        {/* Role-specific action slot */}
        {actionSlot}

        {/* Evidence + Location Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Visual Evidence (Before & Completion) */}
          <div className="rounded-2xl bg-page border border-line p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-fg-muted flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-success" /> Visual Evidence & Completion Proof
            </h3>
            {complaint.evidence && complaint.evidence.length > 0 ? (
              <div className="space-y-3">
                {complaint.evidence.map((ev) => (
                  <div key={ev.id} className="rounded-xl overflow-hidden border border-line bg-card">
                    <img src={ev.file_url} alt="Citizen evidence" className="w-full h-44 object-cover" />
                    <div className="p-2.5 text-[11px] space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge status={ev.verification_status} type="verification" size="sm" />
                        <span className="font-mono text-fg-muted">
                          Score: {Math.round(ev.verification_score * 100)}%
                        </span>
                      </div>
                      {ev.verification_notes && (
                        <p className="text-fg-secondary">{ev.verification_notes}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-fg-muted">No initial evidence attached.</p>
            )}

            {complaint.resolution_evidence_url && (
              <div className="rounded-xl overflow-hidden border border-success/40 bg-card">
                <div className="px-3 py-1.5 bg-success/15 text-success text-[11px] font-bold flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5" /> Engineer Completion Photo
                </div>
                <img
                  src={complaint.resolution_evidence_url}
                  alt="Completion proof"
                  className="w-full h-40 object-cover"
                />
                {complaint.resolution_notes && (
                  <p className="p-2.5 text-xs text-fg-secondary">{complaint.resolution_notes}</p>
                )}
              </div>
            )}
          </div>

          {/* Location Map Preview */}
          <div className="rounded-2xl bg-page border border-line p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-fg-muted flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-primary" /> Location Preview
            </h3>
            {complaint.latitude != null && complaint.longitude != null ? (
              <div className="space-y-2">
                <ComplaintLocationPicker
                  center={{ latitude: complaint.latitude, longitude: complaint.longitude }}
                  value={{ latitude: complaint.latitude, longitude: complaint.longitude }}
                  onChange={() => {}}
                />
                <div className="rounded-xl bg-card border border-line p-3 text-xs space-y-1">
                  <div className="font-semibold text-fg">{complaint.address || 'Pinned location'}</div>
                  {complaint.landmark && (
                    <div className="text-fg-muted">Landmark: {complaint.landmark}</div>
                  )}
                  <div className="font-mono text-[11px] text-primary">
                    {complaint.latitude.toFixed(5)}, {complaint.longitude.toFixed(5)} ({complaint.location_source || 'GPS'})
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-card border border-line p-4 text-xs text-fg-secondary">
                {complaint.address || 'Manual address recorded without coordinates.'}
              </div>
            )}
          </div>
        </div>

        {/* Full Status History Timeline */}
        <ComplaintTimeline
          status={complaint.status}
          history={complaint.status_history}
          isClosedByCitizen={complaint.is_closed_by_citizen}
        />

        {/* Shared Comments Thread */}
        <div className="rounded-2xl bg-page border border-line p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-fg-muted flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-info" /> Cross-Role Notes & Comments ({visibleComments.length})
          </h3>
          <div className="space-y-2 max-h-52 overflow-y-auto">
            {visibleComments.length === 0 ? (
              <p className="text-xs text-fg-muted italic">No comments added yet.</p>
            ) : (
              visibleComments.map((cm) => (
                <div key={cm.id} className="rounded-xl bg-card border border-line p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-fg">{cm.user_name}</span>
                      <span className="px-1.5 py-0.5 rounded bg-card-muted text-[10px] font-bold text-fg-secondary">
                        {cm.user_role}
                      </span>
                      {cm.is_internal && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-warning/15 text-warning text-[10px] font-bold">
                          <Lock className="w-2.5 h-2.5" /> Internal Only
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-fg-muted">
                      {new Date(cm.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-fg-secondary">{cm.comment}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleCommentSubmit} className="flex flex-wrap items-center gap-2 pt-1">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={`Add ${viewerRole === 'CITIZEN' ? 'citizen inquiry' : 'official note'}...`}
              className="flex-1 min-w-[200px] rounded-xl bg-card border border-line px-3 py-2 text-xs text-fg outline-none focus:border-primary"
            />
            {viewerRole !== 'CITIZEN' && (
              <label className="inline-flex items-center gap-1.5 text-xs text-fg-secondary cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                  className="rounded border-line"
                />
                Internal staff only
              </label>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-fg hover:bg-primary-hover"
            >
              <Send className="w-3.5 h-3.5" /> Post
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
