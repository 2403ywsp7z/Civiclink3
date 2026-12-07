import type { ComplaintStatus } from '../types';

// Next statuses each staff role may choose, by the complaint's current status.
// Keep in sync with backend/app/core/complaint_workflow.py (TRANSITIONS):
// the API rejects anything not listed there, so offering other options in the
// UI only produces "Update Failed".

export const OFFICER_NEXT: Partial<Record<ComplaintStatus, ComplaintStatus[]>> = {
  SUBMITTED: ['VERIFIED_BY_OFFICER', 'UNDER_REVIEW', 'REJECTED'],
  UNDER_REVIEW: ['VERIFIED_BY_OFFICER', 'REJECTED'],
  REOPENED: ['VERIFIED_BY_OFFICER', 'UNDER_REVIEW'],
  WORK_COMPLETED_PENDING_VERIFICATION: ['RESOLVED', 'REWORK'],
};

export const ENGINEER_NEXT: Partial<Record<ComplaintStatus, ComplaintStatus[]>> = {
  ASSIGNED: ['IN_PROGRESS'],
  REWORK: ['IN_PROGRESS'],
  IN_PROGRESS: ['WORK_COMPLETED_PENDING_VERIFICATION', 'ON_HOLD'],
  ON_HOLD: ['IN_PROGRESS'],
};

export const NEXT_STATUS_LABEL: Partial<Record<ComplaintStatus, string>> = {
  VERIFIED_BY_OFFICER: 'Verify & send to ward Nagar Sevak',
  UNDER_REVIEW: 'Mark as under review',
  REJECTED: 'Reject complaint',
  RESOLVED: 'Approve work: mark resolved',
  REWORK: 'Send back for rework',
  IN_PROGRESS: 'Start work (in progress)',
  WORK_COMPLETED_PENDING_VERIFICATION: 'Work completed: send for officer check',
  ON_HOLD: 'Put on hold',
};

export const nextOptions = (
  table: Partial<Record<ComplaintStatus, ComplaintStatus[]>>,
  current: ComplaintStatus | undefined,
): ComplaintStatus[] => (current ? table[current] ?? [] : []);
