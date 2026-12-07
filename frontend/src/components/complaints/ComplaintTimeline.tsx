import React from 'react';
import { ComplaintStatus, ComplaintStatusHistory } from '../../types';
import {
  CheckCircle, Clock, PlayCircle, AlertTriangle, ShieldCheck,
  User, Check, XCircle
} from 'lucide-react';

interface ComplaintTimelineProps {
  status: ComplaintStatus;
  history?: ComplaintStatusHistory[];
  isClosedByCitizen?: boolean;
}

const ORDERED_STEPS: { status: ComplaintStatus; label: string; desc: string }[] = [
  { status: 'SUBMITTED', label: 'Submitted', desc: 'Received & ID Issued' },
  { status: 'VERIFIED_BY_OFFICER', label: 'Verified', desc: 'Officer Verified' },
  { status: 'ASSIGNED', label: 'Assigned', desc: 'Engineer Dispatched' },
  { status: 'IN_PROGRESS', label: 'In Progress', desc: 'Active On-Site Work' },
  { status: 'WORK_COMPLETED_PENDING_VERIFICATION', label: 'Work Review', desc: 'Official Verification' },
  { status: 'RESOLVED', label: 'Resolved', desc: 'Approved by Official' },
  { status: 'CLOSED', label: 'Confirmed', desc: 'Citizen Rated & Closed' },
];

const statusLabel = (value: string) => value.toLowerCase().split('_').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');

export const ComplaintTimeline: React.FC<ComplaintTimelineProps> = ({
  status,
  history = [],
  isClosedByCitizen = false,
}) => {
  const getStepIndex = (s: ComplaintStatus) => {
    if (s === 'REJECTED') return -1;
    if (s === 'UNDER_REVIEW' || s === 'APPROVED_BY_NAGAR_SEVAK') return 1;
    if (s === 'ON_HOLD' || s === 'REWORK' || s === 'REOPENED') return 3;
    return ORDERED_STEPS.findIndex((step) => step.status === s);
  };

  const currentIndex = isClosedByCitizen ? ORDERED_STEPS.length - 1 : getStepIndex(status);

  return (
    <div className="p-6 rounded-2xl bg-card/90 border border-primary/20 shadow-xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-base font-bold text-fg flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            Official Complaint Resolution Lifecycle
          </h3>
          <p className="text-xs text-fg-muted">
            End-to-end transparent municipal progression
          </p>
        </div>
        {status === 'REJECTED' ? (
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-danger/15 text-danger border border-danger/40 flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" /> Complaint Rejected
          </span>
        ) : (
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/40">
            Status: {statusLabel(status)}
          </span>
        )}
      </div>

      {/* Horizontal Steps on Desktop */}
      <div className="hidden md:flex items-center justify-between relative mb-8">
        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-card-muted -translate-y-1/2 z-0" />
        <div
          className="absolute top-1/2 left-0 h-0.5 bg-gradient-to-r from-primary to-success -translate-y-1/2 z-0 transition-all duration-700"
          style={{ width: `${Math.min(100, Math.max(0, (currentIndex / (ORDERED_STEPS.length - 1)) * 100))}%` }}
        />

        {ORDERED_STEPS.map((step, idx) => {
          const isDone = currentIndex >= idx;
          const isCurrent = currentIndex === idx;

          return (
            <div key={step.status} className="relative z-10 flex flex-col items-center">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-md ${
                  isCurrent
                    ? 'bg-primary text-primary-fg ring-4 ring-primary/30 scale-110 shadow-glow-cyan'
                    : isDone
                    ? 'bg-success text-primary-fg font-bold'
                    : 'bg-card-muted text-fg-muted border border-line'
                }`}
              >
                {isDone ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
              </div>
              <div className="text-center mt-2 max-w-[110px]">
                <div className={`text-xs font-bold ${isCurrent ? 'text-primary' : isDone ? 'text-fg' : 'text-fg-muted'}`}>
                  {step.label}
                </div>
                <div className="text-[10px] text-fg-muted mt-0.5 line-clamp-1">{step.desc}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Audit History Log */}
      <div className="border-t border-line/80 pt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-fg-muted mb-3 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-success" /> Resolution Audit Trail
        </h4>
        <div className="space-y-3">
          {history.length === 0 ? (
            <div className="text-xs text-fg-muted italic">No transition events recorded yet.</div>
          ) : (
            history.map((h, i) => (
              <div key={h.id || i} className="flex items-start gap-3 text-xs bg-page/60 p-3 rounded-xl border border-line/60">
                <div className="w-6 h-6 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0 mt-0.5">
                  <User className="w-3 h-3" />
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-semibold text-fg">
                      {h.changed_by_name || 'CivicLink'}{h.changed_by_role ? ` · ${statusLabel(h.changed_by_role)}` : ''}
                    </span>
                    <span className="text-[10px] text-fg-muted">
                      {new Date(h.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-primary/90 font-medium mt-0.5">
                      Status changed to <span className="font-bold">{statusLabel(h.to_status)}</span>
                  </div>
                  {h.remarks && (
                    <div className="text-fg-secondary mt-1 bg-card/80 p-2 rounded-lg border border-line/50">
                      "{h.remarks}"
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
