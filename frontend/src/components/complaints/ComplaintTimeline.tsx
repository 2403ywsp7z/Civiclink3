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
  { status: 'SUBMITTED', label: 'Submitted', desc: 'Received & GPS Logged' },
  { status: 'UNDER_REVIEW', label: 'Under Review', desc: 'Department Assessment' },
  { status: 'ASSIGNED', label: 'Assigned', desc: 'Officer & Engineer Dispatched' },
  { status: 'IN_PROGRESS', label: 'In Progress', desc: 'Active On-Site Resolution' },
  { status: 'RESOLVED', label: 'Resolved', desc: 'Evidence Uploaded by Team' },
  { status: 'CLOSED', label: 'Citizen Confirmed', desc: 'Closed with Rating' },
];

export const ComplaintTimeline: React.FC<ComplaintTimelineProps> = ({
  status,
  history = [],
  isClosedByCitizen = false,
}) => {
  const getStepIndex = (s: ComplaintStatus) => {
    if (s === 'REJECTED') return -1;
    if (s === 'ON_HOLD') return 2;
    if (s === 'REOPENED') return 3;
    return ORDERED_STEPS.findIndex((step) => step.status === s);
  };

  const currentIndex = getStepIndex(status);

  return (
    <div className="p-6 rounded-2xl bg-slate-900/90 border border-cyan-500/20 shadow-xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            Official Complaint Resolution Lifecycle
          </h3>
          <p className="text-xs text-slate-400">
            End-to-end transparent municipal progression
          </p>
        </div>
        {status === 'REJECTED' ? (
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" /> Complaint Rejected
          </span>
        ) : (
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
            Status: {status.replace('_', ' ')}
          </span>
        )}
      </div>

      {/* Horizontal Steps on Desktop */}
      <div className="hidden md:flex items-center justify-between relative mb-8">
        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-slate-800 -translate-y-1/2 z-0" />
        <div
          className="absolute top-1/2 left-0 h-0.5 bg-gradient-to-r from-cyan-500 to-emerald-400 -translate-y-1/2 z-0 transition-all duration-700"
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
                    ? 'bg-cyan-500 text-slate-950 ring-4 ring-cyan-500/30 scale-110 shadow-glow-cyan'
                    : isDone
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {isDone ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
              </div>
              <div className="text-center mt-2 max-w-[110px]">
                <div className={`text-xs font-bold ${isCurrent ? 'text-cyan-300' : isDone ? 'text-white' : 'text-slate-500'}`}>
                  {step.label}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">{step.desc}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Audit History Log */}
      <div className="border-t border-slate-800/80 pt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Resolution Audit Trail
        </h4>
        <div className="space-y-3">
          {history.length === 0 ? (
            <div className="text-xs text-slate-500 italic">No transition events recorded yet.</div>
          ) : (
            history.map((h, i) => (
              <div key={h.id || i} className="flex items-start gap-3 text-xs bg-slate-950/60 p-3 rounded-xl border border-slate-800/60">
                <div className="w-6 h-6 rounded-full bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400 shrink-0 mt-0.5">
                  <User className="w-3 h-3" />
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-semibold text-slate-200">
                      {h.changed_by_name || 'System Auto-Workflow'} ({h.changed_by_role || 'SYSTEM'})
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {new Date(h.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-cyan-400/90 font-medium mt-0.5">
                    Transitioned to: <span className="font-bold">{h.to_status}</span>
                  </div>
                  {h.remarks && (
                    <div className="text-slate-300 mt-1 bg-slate-900/80 p-2 rounded-lg border border-slate-800/50">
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
