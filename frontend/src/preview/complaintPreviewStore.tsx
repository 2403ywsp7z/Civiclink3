import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  Role,
} from '../types';
import {
  INITIAL_PREVIEW_COMPLAINTS,
  PREVIEW_ACTORS,
  PREVIEW_DEPARTMENTS,
  PREVIEW_ENGINEERS,
  PREVIEW_IMAGES,
  PREVIEW_WARDS,
} from './previewData';

export type PreviewScreenId =
  | 'CITIZEN_SUBMIT'
  | 'CITIZEN_MY_COMPLAINTS'
  | 'NAGAR_SEVAK_MANAGE'
  | 'ENGINEER_ASSIGNED'
  | 'OFFICER_MONITOR'
  | 'ADMIN_MONITOR';

export interface PreviewSyncEvent {
  id: string;
  timestamp: string;
  tracking_number: string;
  actor_role: Role;
  actor_name: string;
  summary: string;
  from_status?: ComplaintStatus;
  to_status: ComplaintStatus;
}

export interface SubmitPreviewComplaintInput {
  title: string;
  description: string;
  category: ComplaintCategory;
  ward_id: string;
  priority: ComplaintPriority;
  address: string;
  landmark?: string;
  latitude: number | null;
  longitude: number | null;
  location_source: 'GPS' | 'MANUAL';
  evidence_url?: string;
  evidence_source?: 'CAMERA_CAPTURE' | 'UPLOADED_FILE';
}

export interface WorkflowScenarioStep {
  step: number;
  label: string;
  role: string;
  screen: PreviewScreenId;
  done: boolean;
}

interface ComplaintPreviewContextValue {
  complaints: Complaint[];
  activeScreen: PreviewScreenId;
  setActiveScreen: (screen: PreviewScreenId) => void;
  activeComplaintId: string | null;
  setActiveComplaintId: (id: string | null) => void;
  activeComplaint: Complaint | null;
  syncEvents: PreviewSyncEvent[];
  scenarioSteps: WorkflowScenarioStep[];
  submitComplaint: (input: SubmitPreviewComplaintInput) => Complaint;
  verifyAndAssignComplaint: (
    complaintId: string,
    engineerId: string,
    remarks: string,
    priority?: ComplaintPriority,
  ) => void;
  rejectComplaint: (complaintId: string, remarks: string, actorRole: 'NAGAR_SEVAK' | 'OFFICER') => void;
  engineerAcceptAndStart: (complaintId: string, remarks?: string) => void;
  engineerSubmitCompletion: (
    complaintId: string,
    resolutionNotes: string,
    completionImageUrl: string,
    markAsPendingReview?: boolean,
  ) => void;
  engineerHoldOrResume: (complaintId: string, nextStatus: 'ON_HOLD' | 'IN_PROGRESS', remarks: string) => void;
  officialReviewCompletion: (
    complaintId: string,
    decision: 'RESOLVED' | 'REWORK',
    remarks: string,
    actorRole: 'NAGAR_SEVAK' | 'OFFICER' | 'ADMIN',
  ) => void;
  citizenRateAndClose: (complaintId: string, rating: number, feedback: string) => void;
  citizenReopenComplaint: (complaintId: string, reason: string) => void;
  addComment: (complaintId: string, role: Role, comment: string, isInternal?: boolean) => void;
  resetPreview: () => void;
}

const ComplaintPreviewContext = createContext<ComplaintPreviewContextValue | null>(null);

const categoryDepartmentCode = (category: ComplaintCategory): string => {
  switch (category) {
    case 'ROADS_POTHOLES':
    case 'PUBLIC_PROPERTY':
      return 'PWD';
    case 'WATER_LEAKAGE':
    case 'DRAINAGE':
      return 'WTR';
    case 'STREETLIGHTS':
    case 'ELECTRICITY':
      return 'PWR';
    case 'GARBAGE_WASTE':
    case 'SANITATION':
    case 'HEALTH':
      return 'SAN';
    default:
      return 'PWD';
  }
};

const generatePreviewTrackingNumber = (): string => {
  const digits = Math.floor(10000 + Math.random() * 89999);
  return `CIV-2026-${digits}`;
};

export const ComplaintPreviewProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [complaints, setComplaints] = useState<Complaint[]>(INITIAL_PREVIEW_COMPLAINTS);
  const [activeScreen, setActiveScreen] = useState<PreviewScreenId>('CITIZEN_SUBMIT');
  const [activeComplaintId, setActiveComplaintId] = useState<string | null>(
    INITIAL_PREVIEW_COMPLAINTS[0]?.id ?? null,
  );
  const [syncEvents, setSyncEvents] = useState<PreviewSyncEvent[]>([
    {
      id: 'preview-evt-init',
      timestamp: new Date().toISOString(),
      tracking_number: 'CIV-2026-41082',
      actor_role: 'ADMIN',
      actor_name: 'Preview Session Initialized',
      summary: 'Isolated local preview state loaded (no Supabase writes).',
      to_status: 'IN_PROGRESS',
    },
  ]);

  // Track the most recently submitted preview complaint for the 10-step scenario tracker
  const [scenarioComplaintId, setScenarioComplaintId] = useState<string | null>(null);

  const pushSyncEvent = useCallback((evt: Omit<PreviewSyncEvent, 'id' | 'timestamp'>) => {
    setSyncEvents((prev) => [
      {
        ...evt,
        id: `preview-evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      },
      ...prev.slice(0, 24),
    ]);
  }, []);

  const submitComplaint = useCallback(
    (input: SubmitPreviewComplaintInput): Complaint => {
      const now = new Date().toISOString();
      const ward = PREVIEW_WARDS.find((w) => w.id === input.ward_id) ?? PREVIEW_WARDS[0];
      const deptCode = categoryDepartmentCode(input.category);
      const dept = PREVIEW_DEPARTMENTS.find((d) => d.code === deptCode) ?? PREVIEW_DEPARTMENTS[0];
      const citizen = PREVIEW_ACTORS.CITIZEN;
      const tracking = generatePreviewTrackingNumber();
      const id = `preview-c-${Date.now()}`;
      const evidenceUrl = input.evidence_url || PREVIEW_IMAGES.potholeBefore;

      const slaDeadline = new Date(
        Date.now() + (dept.sla_hours_default ?? 48) * 3600_000,
      ).toISOString();

      const created: Complaint = {
        id,
        tracking_number: tracking,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category,
        status: 'SUBMITTED',
        priority: input.priority,
        citizen_id: citizen.id,
        citizen_name: citizen.name,
        ward_id: ward.id,
        ward_name: ward.name,
        ward_number: ward.ward_number,
        department_id: dept.id,
        department_name: dept.name,
        assigned_officer_id: PREVIEW_ACTORS.OFFICER.id,
        assigned_officer_name: PREVIEW_ACTORS.OFFICER.name,
        latitude: input.latitude,
        longitude: input.longitude,
        location_source: input.location_source,
        is_gps_verified: input.location_source === 'GPS',
        address: input.address.trim(),
        landmark: input.landmark?.trim() || undefined,
        sla_deadline: slaDeadline,
        is_closed_by_citizen: false,
        evidence_count: 1,
        primary_image_url: evidenceUrl,
        created_at: now,
        updated_at: now,
        evidence: [
          {
            id: `preview-ev-${Date.now()}`,
            file_url: evidenceUrl,
            file_type: 'image/jpeg',
            file_size_bytes: 184320,
            source: input.evidence_source || 'CAMERA_CAPTURE',
            sha256_hash: `preview_sha256_${tracking.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
            latitude: input.latitude ?? undefined,
            longitude: input.longitude ?? undefined,
            captured_at: now,
            verification_status: input.location_source === 'GPS' ? 'VERIFIED' : 'NEEDS_REVIEW',
            verification_score: input.location_source === 'GPS' ? 0.96 : 0.74,
            verification_notes:
              input.location_source === 'GPS'
                ? '[PREVIEW] GPS coordinates & ward boundary validated locally.'
                : '[PREVIEW] Manual pin recorded; visual confirmation pending.',
            created_at: now,
          },
        ],
        status_history: [
          {
            id: `preview-h-${Date.now()}`,
            to_status: 'SUBMITTED',
            remarks: `Submitted by Citizen in preview mode (${input.location_source} location). Unique ID ${tracking} generated.`,
            changed_by_name: citizen.name,
            changed_by_role: 'CITIZEN',
            created_at: now,
          },
        ],
        comments: [],
      };

      setComplaints((prev) => [created, ...prev]);
      setActiveComplaintId(created.id);
      setScenarioComplaintId(created.id);
      pushSyncEvent({
        tracking_number: tracking,
        actor_role: 'CITIZEN',
        actor_name: citizen.name,
        to_status: 'SUBMITTED',
        summary: `New complaint ${tracking} created and broadcast to Nagar Sevak, Gov. Officer & Admin preview queues.`,
      });
      return created;
    },
    [pushSyncEvent],
  );

  const mutateComplaint = useCallback(
    (
      complaintId: string,
      updater: (current: Complaint, now: string) => {
        updated: Complaint;
        event?: Omit<PreviewSyncEvent, 'id' | 'timestamp'>;
      },
    ) => {
      const now = new Date().toISOString();
      let capturedEvent: Omit<PreviewSyncEvent, 'id' | 'timestamp'> | undefined;
      setComplaints((prev) =>
        prev.map((c) => {
          if (c.id !== complaintId) return c;
          const res = updater(c, now);
          capturedEvent = res.event;
          return res.updated;
        }),
      );
      if (capturedEvent) pushSyncEvent(capturedEvent);
    },
    [pushSyncEvent],
  );

  const verifyAndAssignComplaint = useCallback(
    (
      complaintId: string,
      engineerId: string,
      remarks: string,
      priority?: ComplaintPriority,
    ) => {
      const ns = PREVIEW_ACTORS.NAGAR_SEVAK;
      const eng = PREVIEW_ENGINEERS.find((e) => e.id === engineerId) ?? PREVIEW_ENGINEERS[0];
      mutateComplaint(complaintId, (c, now) => {
        const prevStatus = c.status;
        const verifiedEntry = {
          id: `preview-h-${Date.now()}-v`,
          from_status: prevStatus,
          to_status: 'APPROVED_BY_NAGAR_SEVAK' as ComplaintStatus,
          remarks: 'Ward verification completed by Nagar Sevak.',
          changed_by_name: ns.name,
          changed_by_role: 'NAGAR_SEVAK',
          created_at: now,
        };
        const assignedEntry = {
          id: `preview-h-${Date.now()}-a`,
          from_status: 'APPROVED_BY_NAGAR_SEVAK' as ComplaintStatus,
          to_status: 'ASSIGNED' as ComplaintStatus,
          remarks: remarks.trim() || `Assigned to ${eng.name} (${eng.designation}).`,
          changed_by_name: ns.name,
          changed_by_role: 'NAGAR_SEVAK',
          created_at: now,
        };
        const extraEntries =
          prevStatus === 'SUBMITTED' || prevStatus === 'UNDER_REVIEW' || prevStatus === 'REOPENED'
            ? [verifiedEntry, assignedEntry]
            : [
                {
                  ...assignedEntry,
                  from_status: prevStatus,
                },
              ];

        return {
          updated: {
            ...c,
            status: 'ASSIGNED',
            priority: priority ?? c.priority,
            assigned_engineer_id: eng.id,
            assigned_engineer_name: eng.name,
            updated_at: now,
            status_history: [...(c.status_history ?? []), ...extraEntries],
          },
          event: {
            tracking_number: c.tracking_number,
            actor_role: 'NAGAR_SEVAK',
            actor_name: ns.name,
            from_status: prevStatus,
            to_status: 'ASSIGNED',
            summary: `Nagar Sevak verified ${c.tracking_number} and assigned ${eng.name}. Synced to Engineer & all dashboards.`,
          },
        };
      });
    },
    [mutateComplaint],
  );

  const rejectComplaint = useCallback(
    (complaintId: string, remarks: string, actorRole: 'NAGAR_SEVAK' | 'OFFICER') => {
      const actor = PREVIEW_ACTORS[actorRole];
      mutateComplaint(complaintId, (c, now) => ({
        updated: {
          ...c,
          status: 'REJECTED',
          updated_at: now,
          status_history: [
            ...(c.status_history ?? []),
            {
              id: `preview-h-${Date.now()}`,
              from_status: c.status,
              to_status: 'REJECTED',
              remarks: remarks.trim() || 'Marked rejected after verification.',
              changed_by_name: actor.name,
              changed_by_role: actorRole,
              created_at: now,
            },
          ],
        },
        event: {
          tracking_number: c.tracking_number,
          actor_role: actorRole,
          actor_name: actor.name,
          from_status: c.status,
          to_status: 'REJECTED',
          summary: `${c.tracking_number} marked REJECTED by ${actor.name}.`,
        },
      }));
    },
    [mutateComplaint],
  );

  const engineerAcceptAndStart = useCallback(
    (complaintId: string, remarks?: string) => {
      mutateComplaint(complaintId, (c, now) => {
        const engName = c.assigned_engineer_name || PREVIEW_ACTORS.ENGINEER.name;
        const note =
          remarks?.trim() ||
          `Assignment accepted by ${engName}. Site inspection and repair crew mobilization started.`;
        return {
          updated: {
            ...c,
            status: 'IN_PROGRESS',
            updated_at: now,
            status_history: [
              ...(c.status_history ?? []),
              {
                id: `preview-h-${Date.now()}`,
                from_status: c.status,
                to_status: 'IN_PROGRESS',
                remarks: note,
                changed_by_name: engName,
                changed_by_role: 'ENGINEER',
                created_at: now,
              },
            ],
          },
          event: {
            tracking_number: c.tracking_number,
            actor_role: 'ENGINEER',
            actor_name: engName,
            from_status: c.status,
            to_status: 'IN_PROGRESS',
            summary: `Engineer accepted ${c.tracking_number} and moved status to IN_PROGRESS across all 5 dashboards.`,
          },
        };
      });
    },
    [mutateComplaint],
  );

  const engineerSubmitCompletion = useCallback(
    (
      complaintId: string,
      resolutionNotes: string,
      completionImageUrl: string,
      markAsPendingReview: boolean = true,
    ) => {
      mutateComplaint(complaintId, (c, now) => {
        const engName = c.assigned_engineer_name || PREVIEW_ACTORS.ENGINEER.name;
        const nextStatus: ComplaintStatus = markAsPendingReview
          ? 'WORK_COMPLETED_PENDING_VERIFICATION'
          : 'IN_PROGRESS';
        return {
          updated: {
            ...c,
            status: nextStatus,
            resolution_notes: resolutionNotes.trim(),
            resolution_evidence_url: completionImageUrl || PREVIEW_IMAGES.potholeAfter,
            updated_at: now,
            status_history: [
              ...(c.status_history ?? []),
              {
                id: `preview-h-${Date.now()}`,
                from_status: c.status,
                to_status: nextStatus,
                remarks: markAsPendingReview
                  ? `Work completed by engineer & submitted for Nagar Sevak review: ${resolutionNotes.trim()}`
                  : `Field progress note: ${resolutionNotes.trim()}`,
                changed_by_name: engName,
                changed_by_role: 'ENGINEER',
                created_at: now,
              },
            ],
          },
          event: {
            tracking_number: c.tracking_number,
            actor_role: 'ENGINEER',
            actor_name: engName,
            from_status: c.status,
            to_status: nextStatus,
            summary: markAsPendingReview
              ? `Engineer submitted completion proof for ${c.tracking_number}. Ready for Nagar Sevak / Officer verification.`
              : `Engineer logged field progress update on ${c.tracking_number}.`,
          },
        };
      });
    },
    [mutateComplaint],
  );

  const engineerHoldOrResume = useCallback(
    (complaintId: string, nextStatus: 'ON_HOLD' | 'IN_PROGRESS', remarks: string) => {
      mutateComplaint(complaintId, (c, now) => {
        const engName = c.assigned_engineer_name || PREVIEW_ACTORS.ENGINEER.name;
        return {
          updated: {
            ...c,
            status: nextStatus,
            updated_at: now,
            status_history: [
              ...(c.status_history ?? []),
              {
                id: `preview-h-${Date.now()}`,
                from_status: c.status,
                to_status: nextStatus,
                remarks: remarks.trim() || `Status updated to ${nextStatus}`,
                changed_by_name: engName,
                changed_by_role: 'ENGINEER',
                created_at: now,
              },
            ],
          },
          event: {
            tracking_number: c.tracking_number,
            actor_role: 'ENGINEER',
            actor_name: engName,
            from_status: c.status,
            to_status: nextStatus,
            summary: `${c.tracking_number} updated to ${nextStatus} by ${engName}.`,
          },
        };
      });
    },
    [mutateComplaint],
  );

  const officialReviewCompletion = useCallback(
    (
      complaintId: string,
      decision: 'RESOLVED' | 'REWORK',
      remarks: string,
      actorRole: 'NAGAR_SEVAK' | 'OFFICER' | 'ADMIN',
    ) => {
      const actor = PREVIEW_ACTORS[actorRole];
      mutateComplaint(complaintId, (c, now) => ({
        updated: {
          ...c,
          status: decision,
          resolved_at: decision === 'RESOLVED' ? now : c.resolved_at,
          updated_at: now,
          status_history: [
            ...(c.status_history ?? []),
            {
              id: `preview-h-${Date.now()}`,
              from_status: c.status,
              to_status: decision,
              remarks:
                remarks.trim() ||
                (decision === 'RESOLVED'
                  ? `Completion inspected and approved by ${actor.name}.`
                  : `Rework requested by ${actor.name}.`),
              changed_by_name: actor.name,
              changed_by_role: actorRole,
              created_at: now,
            },
          ],
        },
        event: {
          tracking_number: c.tracking_number,
          actor_role: actorRole,
          actor_name: actor.name,
          from_status: c.status,
          to_status: decision,
          summary: `${actor.name} marked ${c.tracking_number} as ${decision}. Citizen & all dashboards updated.`,
        },
      }));
    },
    [mutateComplaint],
  );

  const citizenRateAndClose = useCallback(
    (complaintId: string, rating: number, feedback: string) => {
      const citizen = PREVIEW_ACTORS.CITIZEN;
      mutateComplaint(complaintId, (c, now) => ({
        updated: {
          ...c,
          status: 'CLOSED',
          citizen_rating: rating,
          citizen_feedback: feedback.trim() || undefined,
          is_closed_by_citizen: true,
          updated_at: now,
          status_history: [
            ...(c.status_history ?? []),
            {
              id: `preview-h-${Date.now()}`,
              from_status: c.status,
              to_status: 'CLOSED',
              remarks: `Citizen confirmed resolution (${rating}/5 stars)${feedback.trim() ? `: "${feedback.trim()}"` : '.'}`,
              changed_by_name: citizen.name,
              changed_by_role: 'CITIZEN',
              created_at: now,
            },
          ],
        },
        event: {
          tracking_number: c.tracking_number,
          actor_role: 'CITIZEN',
          actor_name: citizen.name,
          from_status: c.status,
          to_status: 'CLOSED',
          summary: `Citizen rated (${rating}/5) and closed ${c.tracking_number}. Lifecycle complete.`,
        },
      }));
    },
    [mutateComplaint],
  );

  const citizenReopenComplaint = useCallback(
    (complaintId: string, reason: string) => {
      const citizen = PREVIEW_ACTORS.CITIZEN;
      mutateComplaint(complaintId, (c, now) => ({
        updated: {
          ...c,
          status: 'REOPENED',
          is_closed_by_citizen: false,
          updated_at: now,
          status_history: [
            ...(c.status_history ?? []),
            {
              id: `preview-h-${Date.now()}`,
              from_status: c.status,
              to_status: 'REOPENED',
              remarks: `Citizen reopened complaint: ${reason.trim()}`,
              changed_by_name: citizen.name,
              changed_by_role: 'CITIZEN',
              created_at: now,
            },
          ],
        },
        event: {
          tracking_number: c.tracking_number,
          actor_role: 'CITIZEN',
          actor_name: citizen.name,
          from_status: c.status,
          to_status: 'REOPENED',
          summary: `Citizen reopened ${c.tracking_number}. Returned to Nagar Sevak triage.`,
        },
      }));
    },
    [mutateComplaint],
  );

  const addComment = useCallback(
    (complaintId: string, role: Role, comment: string, isInternal: boolean = false) => {
      if (!comment.trim()) return;
      const actor = PREVIEW_ACTORS[role];
      mutateComplaint(complaintId, (c, now) => ({
        updated: {
          ...c,
          updated_at: now,
          comments: [
            ...(c.comments ?? []),
            {
              id: `preview-cm-${Date.now()}`,
              user_id: actor.id,
              user_name: actor.name,
              user_role: role,
              comment: comment.trim(),
              is_internal: role === 'CITIZEN' ? false : isInternal,
              created_at: now,
            },
          ],
        },
      }));
    },
    [mutateComplaint],
  );

  const resetPreview = useCallback(() => {
    setComplaints(INITIAL_PREVIEW_COMPLAINTS);
    setActiveComplaintId(INITIAL_PREVIEW_COMPLAINTS[0]?.id ?? null);
    setScenarioComplaintId(null);
    setActiveScreen('CITIZEN_SUBMIT');
    setSyncEvents([
      {
        id: `preview-evt-reset-${Date.now()}`,
        timestamp: new Date().toISOString(),
        tracking_number: 'CIV-2026-41082',
        actor_role: 'ADMIN',
        actor_name: 'Preview Reset',
        summary: 'Preview workspace reset to initial sample state.',
        to_status: 'IN_PROGRESS',
      },
    ]);
  }, []);

  const activeComplaint = useMemo(
    () => complaints.find((c) => c.id === activeComplaintId) ?? complaints[0] ?? null,
    [complaints, activeComplaintId],
  );

  // Derive the 10-step scenario progress from the active scenario complaint (or latest citizen-submitted complaint)
  const scenarioTarget = useMemo(() => {
    if (scenarioComplaintId) {
      return complaints.find((c) => c.id === scenarioComplaintId) ?? null;
    }
    return complaints.find((c) => c.tracking_number.startsWith('CIV-2026-') && !c.id.startsWith('preview-c-10')) ?? null;
  }, [complaints, scenarioComplaintId]);

  const scenarioSteps = useMemo<WorkflowScenarioStep[]>(() => {
    const historyStatuses = new Set((scenarioTarget?.status_history ?? []).map((h) => h.to_status));
    const hasSubmitted = !!scenarioTarget;
    const hasAssigned = hasSubmitted && (historyStatuses.has('ASSIGNED') || !!scenarioTarget?.assigned_engineer_id);
    const hasInProgress = hasSubmitted && historyStatuses.has('IN_PROGRESS');
    const hasReview =
      hasSubmitted &&
      (historyStatuses.has('WORK_COMPLETED_PENDING_VERIFICATION') ||
        historyStatuses.has('RESOLVED') ||
        historyStatuses.has('CLOSED'));
    const hasResolved =
      hasSubmitted && (historyStatuses.has('RESOLVED') || historyStatuses.has('CLOSED'));
    const hasClosed = hasSubmitted && historyStatuses.has('CLOSED');

    return [
      { step: 1, label: 'Submit pothole complaint', role: 'Citizen', screen: 'CITIZEN_SUBMIT', done: hasSubmitted },
      { step: 2, label: 'Unique ID issued', role: 'System', screen: 'CITIZEN_MY_COMPLAINTS', done: hasSubmitted },
      { step: 3, label: 'Appears in Nagar Sevak queue', role: 'Nagar Sevak', screen: 'NAGAR_SEVAK_MANAGE', done: hasSubmitted },
      { step: 4, label: 'Nagar Sevak assigns Engineer', role: 'Nagar Sevak', screen: 'NAGAR_SEVAK_MANAGE', done: hasAssigned },
      { step: 5, label: 'Engineer sees assignment', role: 'Engineer', screen: 'ENGINEER_ASSIGNED', done: hasAssigned },
      { step: 6, label: 'Engineer marks IN_PROGRESS', role: 'Engineer', screen: 'ENGINEER_ASSIGNED', done: hasInProgress },
      { step: 7, label: 'Nagar Sevak reviews completion', role: 'Nagar Sevak', screen: 'NAGAR_SEVAK_MANAGE', done: hasResolved || hasReview },
      { step: 8, label: 'Gov. Officer monitors SLA', role: 'Officer', screen: 'OFFICER_MONITOR', done: hasSubmitted },
      { step: 9, label: 'Admin views global record', role: 'Admin', screen: 'ADMIN_MONITOR', done: hasSubmitted },
      { step: 10, label: 'Citizen tracks & confirms', role: 'Citizen', screen: 'CITIZEN_MY_COMPLAINTS', done: hasClosed || hasResolved },
    ];
  }, [scenarioTarget]);

  const value: ComplaintPreviewContextValue = {
    complaints,
    activeScreen,
    setActiveScreen,
    activeComplaintId,
    setActiveComplaintId,
    activeComplaint,
    syncEvents,
    scenarioSteps,
    submitComplaint,
    verifyAndAssignComplaint,
    rejectComplaint,
    engineerAcceptAndStart,
    engineerSubmitCompletion,
    engineerHoldOrResume,
    officialReviewCompletion,
    citizenRateAndClose,
    citizenReopenComplaint,
    addComment,
    resetPreview,
  };

  return (
    <ComplaintPreviewContext.Provider value={value}>
      {children}
    </ComplaintPreviewContext.Provider>
  );
};

export const useComplaintPreview = (): ComplaintPreviewContextValue => {
  const ctx = useContext(ComplaintPreviewContext);
  if (!ctx) {
    throw new Error('useComplaintPreview must be used within ComplaintPreviewProvider');
  }
  return ctx;
};
