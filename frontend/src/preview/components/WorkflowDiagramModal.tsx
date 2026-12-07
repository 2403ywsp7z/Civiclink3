import React from 'react';
import {
  ArrowDown, ArrowRight, CheckCircle2, Database, GitBranch,
  Radio, ShieldCheck, UserCheck, Wrench, X
} from 'lucide-react';

interface WorkflowDiagramModalProps {
  open: boolean;
  onClose: () => void;
}

const FLOW_STEPS = [
  {
    actor: '1. Citizen',
    action: 'Submits complaint + GPS/address + evidence',
    status: 'SUBMITTED',
    badgeClass: 'bg-info/15 text-info border-info/30',
    detail: 'Generates unique ID (CIV-2026-XXXXX) and notifies Ward Nagar Sevak, Dept Officer & Admin.',
  },
  {
    actor: '2. Nagar Sevak (Ward Rep)',
    action: 'Verifies ward grievance & assigns Engineer',
    status: 'APPROVED_BY_NAGAR_SEVAK → ASSIGNED',
    badgeClass: 'bg-warning/15 text-warning border-warning/30',
    detail: 'Checks duplicate/validity, picks field Engineer from department roster, and sets SLA.',
  },
  {
    actor: '3. Field Engineer',
    action: 'Accepts assignment, works on-site & uploads proof',
    status: 'IN_PROGRESS → WORK_COMPLETED_PENDING_VERIFICATION',
    badgeClass: 'bg-primary/15 text-primary border-primary/30',
    detail: 'Updates repair progress and submits completion photo + technical notes for official sign-off.',
  },
  {
    actor: '4. Nagar Sevak / Gov. Officer',
    action: 'Reviews completion & monitors SLA',
    status: 'RESOLVED (or REWORK)',
    badgeClass: 'bg-success/15 text-success border-success/30',
    detail: 'Verifies before/after evidence. Officer tracks department SLAs; Admin oversees system-wide logs.',
  },
  {
    actor: '5. Citizen (Closure)',
    action: 'Tracks live timeline, rates service & closes',
    status: 'CLOSED (or REOPENED)',
    badgeClass: 'bg-success/15 text-success border-success/30',
    detail: 'Same canonical complaint record remains visible across all 5 dashboards at every transition.',
  },
];

export const WorkflowDiagramModal: React.FC<WorkflowDiagramModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Complaint Management Workflow Blueprint"
    >
      <div className="w-full max-w-4xl rounded-3xl border border-info/40 bg-card shadow-2xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 relative space-y-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close workflow diagram"
          className="absolute top-5 right-5 rounded-xl p-2 text-fg-muted hover:bg-card-muted hover:text-fg"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-info/15 border border-info/30 px-3 py-1 text-xs font-bold text-info">
            <GitBranch className="w-3.5 h-3.5" /> Phase 1 Architecture Blueprint
          </div>
          <h2 className="mt-2 text-2xl font-extrabold text-fg">
            Centralized Complaint Lifecycle & Cross-Dashboard Sync
          </h2>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Full diagram source lives in <code className="rounded bg-page px-1.5 py-0.5 text-primary">diagrams/complaint_management_workflow.md</code>.
          </p>
        </div>

        {/* Architecture Layer Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="rounded-2xl border border-line bg-page p-4 space-y-1">
            <div className="font-bold text-primary flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> FastAPI RBAC & State Guard
            </div>
            <p className="text-fg-secondary">
              Validates JWT, ward/dept scope (<code className="text-fg">complaint_scope.py</code>), and role-permitted status transitions (Phase 5).
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-page p-4 space-y-1">
            <div className="font-bold text-success flex items-center gap-1.5">
              <Database className="w-4 h-4" /> Supabase PostgreSQL + RLS
            </div>
            <p className="text-fg-secondary">
              Single canonical row in <code className="text-fg">complaints</code> + immutable <code className="text-fg">complaint_status_history</code> & <code className="text-fg">audit_logs</code> (Phase 6).
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-page p-4 space-y-1">
            <div className="font-bold text-warning flex items-center gap-1.5">
              <Radio className="w-4 h-4" /> Supabase Realtime Sync
            </div>
            <p className="text-fg-secondary">
              Broadcasts row updates to Citizen, Nagar Sevak, Engineer, Officer & Admin views instantly (Phase 7).
            </p>
          </div>
        </div>

        {/* Step-by-Step Flow */}
        <div className="space-y-3">
          {FLOW_STEPS.map((step, i) => (
            <React.Fragment key={step.actor}>
              <div className="rounded-2xl border border-line bg-page/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-fg">{step.actor}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-fg-muted hidden sm:inline" />
                    <span className="text-xs font-semibold text-primary">{step.action}</span>
                  </div>
                  <p className="text-xs text-fg-secondary">{step.detail}</p>
                </div>
                <span className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-mono font-bold ${step.badgeClass}`}>
                  {step.status}
                </span>
              </div>
              {i < FLOW_STEPS.length - 1 && (
                <div className="flex justify-center">
                  <ArrowDown className="w-4 h-4 text-fg-muted" />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Error Handling Summary */}
        <div className="rounded-2xl border border-line bg-page p-4 text-xs space-y-2">
          <div className="font-bold text-fg flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-success" /> Guardrails & Error Handling Built Into Design
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-fg-secondary">
            <li>• <strong>422 Validation:</strong> Rejects missing location, invalid ward, or short descriptions.</li>
            <li>• <strong>403 Scope Guard:</strong> Nagar Sevak restricted to own ward; Citizen to own submissions.</li>
            <li>• <strong>409 Conflict:</strong> Prevents invalid state jumps (e.g., closing before verification).</li>
            <li>• <strong>Realtime Fallback:</strong> Auto-falls back to visible-tab polling if socket drops.</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
