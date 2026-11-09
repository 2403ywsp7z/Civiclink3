import React from 'react';
import {
  ComplaintStatus, ProjectStatus, VerificationStatus,
  EmergencyStatus, Role
} from '../../types';
import {
  CheckCircle, Clock, AlertTriangle, PlayCircle, ShieldCheck,
  ShieldAlert, ShieldQuestion, HelpCircle, XCircle
} from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  type?: 'complaint' | 'project' | 'verification' | 'emergency' | 'role';
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  type = 'complaint',
  size = 'sm',
}) => {
  const pad = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm font-medium';

  // --- Complaint Status ---
  if (type === 'complaint') {
    switch (status as ComplaintStatus) {
      case 'SUBMITTED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-blue-500/15 text-blue-400 border border-blue-500/30 ${pad}`}>
            <Clock className="w-3 h-3" /> Submitted
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-amber-500/15 text-amber-400 border border-amber-500/30 ${pad}`}>
            <AlertTriangle className="w-3 h-3" /> Under Review
          </span>
        );
      case 'ASSIGNED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-purple-500/15 text-purple-400 border border-purple-500/30 ${pad}`}>
            <PlayCircle className="w-3 h-3" /> Assigned
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 ${pad}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" /> In Progress
          </span>
        );
      case 'RESOLVED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 ${pad}`}>
            <CheckCircle className="w-3 h-3" /> Resolved
          </span>
        );
      case 'CLOSED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-slate-500/15 text-slate-300 border border-slate-600/40 ${pad}`}>
            <CheckCircle className="w-3 h-3" /> Closed
          </span>
        );
      case 'REJECTED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-rose-500/15 text-rose-400 border border-rose-500/30 ${pad}`}>
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      default:
        return <span className={`rounded-full bg-slate-800 text-slate-300 ${pad}`}>{status}</span>;
    }
  }

  // --- Verification Status ---
  if (type === 'verification') {
    switch (status as VerificationStatus) {
      case 'VERIFIED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 ${pad}`}>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> GPS & Metadata Verified
          </span>
        );
      case 'NEEDS_REVIEW':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-amber-500/15 text-amber-300 border border-amber-500/40 ${pad}`}>
            <ShieldQuestion className="w-3.5 h-3.5 text-amber-400" /> Needs Review
          </span>
        );
      case 'SUSPICIOUS':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-rose-500/15 text-rose-300 border border-rose-500/40 ${pad}`}>
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" /> Requires Admin Review
          </span>
        );
      case 'UNVERIFIED':
      default:
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-slate-700/40 text-slate-400 border border-slate-700 ${pad}`}>
            <HelpCircle className="w-3.5 h-3.5" /> Unverified
          </span>
        );
    }
  }

  // --- Project Status ---
  if (type === 'project') {
    switch (status as ProjectStatus) {
      case 'IN_PROGRESS':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 ${pad}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" /> In Progress
          </span>
        );
      case 'COMPLETED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 ${pad}`}>
            <CheckCircle className="w-3 h-3" /> Completed
          </span>
        );
      case 'APPROVED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-blue-500/15 text-blue-400 border border-blue-500/30 ${pad}`}>
            Approved
          </span>
        );
      case 'DELAYED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-rose-500/15 text-rose-400 border border-rose-500/30 ${pad}`}>
            Delayed
          </span>
        );
      default:
        return <span className={`rounded-full bg-slate-800 text-slate-300 ${pad}`}>{status}</span>;
    }
  }

  // --- Emergency Status ---
  if (type === 'emergency') {
    switch (status as EmergencyStatus) {
      case 'AVAILABLE':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 ${pad}`}>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" /> Available 24x7
          </span>
        );
      case 'BUSY':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-amber-500/20 text-amber-300 border border-amber-500/40 ${pad}`}>
            High Load
          </span>
        );
      case 'OFFLINE':
      default:
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-slate-700/40 text-slate-400 border border-slate-700 ${pad}`}>
            Live Status Unavailable
          </span>
        );
    }
  }

  // --- Role Badge ---
  if (type === 'role') {
    switch (status as Role) {
      case 'ADMIN':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/40">ADMIN</span>;
      case 'NAGAR_SEVAK':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">NAGAR SEVAK</span>;
      case 'OFFICER':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-500/40">OFFICER</span>;
      case 'ENGINEER':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">ENGINEER</span>;
      case 'CONTRACTOR':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-orange-500/20 text-orange-300 border border-orange-500/40">CONTRACTOR</span>;
      case 'CITIZEN':
      default:
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">CITIZEN</span>;
    }
  }

  return <span className={`rounded-full bg-slate-800 text-slate-300 ${pad}`}>{status}</span>;
};
