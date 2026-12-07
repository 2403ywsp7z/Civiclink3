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
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-info/15 text-info border border-info/30 ${pad}`}>
            <Clock className="w-3 h-3" /> Submitted
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-warning/15 text-warning border border-warning/30 ${pad}`}>
            <AlertTriangle className="w-3 h-3" /> Under Review
          </span>
        );
      case 'VERIFIED_BY_OFFICER':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-info/15 text-info border border-info/30 ${pad}`}>
            <CheckCircle className="w-3 h-3" /> Verified
          </span>
        );
      case 'APPROVED_BY_NAGAR_SEVAK':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-info/15 text-info border border-info/30 ${pad}`}>
            <ShieldCheck className="w-3 h-3" /> Verified by Nagar Sevak
          </span>
        );
      case 'ASSIGNED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-info/15 text-info border border-info/30 ${pad}`}>
            <PlayCircle className="w-3 h-3" /> Assigned
          </span>
        );
      case 'IN_PROGRESS':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-primary/15 text-primary border border-primary/30 ${pad}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" /> In Progress
          </span>
        );
      case 'ON_HOLD':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-warning/15 text-warning border border-warning/30 ${pad}`}>
            <Clock className="w-3 h-3" /> On Hold
          </span>
        );
      case 'WORK_COMPLETED_PENDING_VERIFICATION':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-warning/15 text-warning border border-warning/30 ${pad}`}>
            <ShieldQuestion className="w-3 h-3" /> Pending Review
          </span>
        );
      case 'REWORK':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-danger/15 text-danger border border-danger/30 ${pad}`}>
            <AlertTriangle className="w-3 h-3" /> Rework Required
          </span>
        );
      case 'REOPENED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-warning/15 text-warning border border-warning/30 ${pad}`}>
            <AlertTriangle className="w-3 h-3" /> Reopened
          </span>
        );
      case 'RESOLVED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-success/15 text-success border border-success/30 ${pad}`}>
            <CheckCircle className="w-3 h-3" /> Resolved
          </span>
        );
      case 'CLOSED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-line-strong/15 text-fg-secondary border border-line-strong/40 ${pad}`}>
            <CheckCircle className="w-3 h-3" /> Closed
          </span>
        );
      case 'REJECTED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-danger/15 text-danger border border-danger/30 ${pad}`}>
            <XCircle className="w-3 h-3" /> Rejected
          </span>
        );
      default:
        return <span className={`rounded-full bg-card-muted text-fg-secondary ${pad}`}>{status}</span>;
    }
  }

  // --- Verification Status ---
  if (type === 'verification') {
    switch (status as VerificationStatus) {
      case 'VERIFIED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-success/15 text-success border border-success/40 ${pad}`}>
            <ShieldCheck className="w-3.5 h-3.5 text-success" /> GPS & Metadata Verified
          </span>
        );
      case 'NEEDS_REVIEW':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-warning/15 text-warning border border-warning/40 ${pad}`}>
            <ShieldQuestion className="w-3.5 h-3.5 text-warning" /> Needs Review
          </span>
        );
      case 'SUSPICIOUS':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-danger/15 text-danger border border-danger/40 ${pad}`}>
            <ShieldAlert className="w-3.5 h-3.5 text-danger" /> Requires Admin Review
          </span>
        );
      case 'UNVERIFIED':
      default:
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-line/40 text-fg-muted border border-line ${pad}`}>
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
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-primary/15 text-primary border border-primary/30 ${pad}`}>
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" /> In Progress
          </span>
        );
      case 'COMPLETED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-success/15 text-success border border-success/30 ${pad}`}>
            <CheckCircle className="w-3 h-3" /> Completed
          </span>
        );
      case 'APPROVED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-info/15 text-info border border-info/30 ${pad}`}>
            Approved
          </span>
        );
      case 'DELAYED':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-danger/15 text-danger border border-danger/30 ${pad}`}>
            Delayed
          </span>
        );
      default:
        return <span className={`rounded-full bg-card-muted text-fg-secondary ${pad}`}>{status}</span>;
    }
  }

  // --- Emergency Status ---
  if (type === 'emergency') {
    switch (status as EmergencyStatus) {
      case 'AVAILABLE':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-success/15 text-success border border-success/40 ${pad}`}>
            <span className="w-2 h-2 rounded-full bg-success" /> Available
          </span>
        );
      case 'BUSY':
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-warning/15 text-warning border border-warning/40 ${pad}`}>
            High Load
          </span>
        );
      case 'OFFLINE':
      default:
        return (
          <span className={`inline-flex items-center gap-1.5 rounded-full font-medium bg-line/40 text-fg-muted border border-line ${pad}`}>
            Live Status Unavailable
          </span>
        );
    }
  }

  // --- Role Badge ---
  if (type === 'role') {
    switch (status as Role) {
      case 'ADMIN':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-danger/15 text-danger border border-danger/40">ADMIN</span>;
      case 'NAGAR_SEVAK':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-warning/15 text-warning border border-warning/40">NAGAR SEVAK</span>;
      case 'OFFICER':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-info/15 text-info border border-info/40">OFFICER</span>;
      case 'ENGINEER':
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-info/15 text-info border border-info/40">ENGINEER</span>;
      case 'CITIZEN':
      default:
        return <span className="px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wider bg-success/15 text-success border border-success/40">CITIZEN</span>;
    }
  }

  return <span className={`rounded-full bg-card-muted text-fg-secondary ${pad}`}>{status}</span>;
};
