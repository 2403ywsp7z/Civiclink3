import React from 'react';
import {
  Camera, ClipboardList, Building2, Wrench, ShieldAlert,
  Activity, CheckCircle2, Circle, ChevronRight
} from 'lucide-react';
import { PreviewScreenId, useComplaintPreview } from '../complaintPreviewStore';

interface ScreenTab {
  id: PreviewScreenId;
  roleLabel: string;
  screenLabel: string;
  icon: React.FC<{ className?: string }>;
  accent: string;
}

const SCREEN_TABS: ScreenTab[] = [
  {
    id: 'CITIZEN_SUBMIT',
    roleLabel: 'Citizen',
    screenLabel: '1. Submit Complaint',
    icon: Camera,
    accent: 'text-primary border-primary bg-primary/15',
  },
  {
    id: 'CITIZEN_MY_COMPLAINTS',
    roleLabel: 'Citizen',
    screenLabel: '2. My Complaints',
    icon: ClipboardList,
    accent: 'text-success border-success bg-success/15',
  },
  {
    id: 'NAGAR_SEVAK_MANAGE',
    roleLabel: 'Nagar Sevak',
    screenLabel: '3. Ward Management',
    icon: Building2,
    accent: 'text-warning border-warning bg-warning/15',
  },
  {
    id: 'ENGINEER_ASSIGNED',
    roleLabel: 'Engineer',
    screenLabel: '4. Assigned Queue',
    icon: Wrench,
    accent: 'text-info border-info bg-info/15',
  },
  {
    id: 'OFFICER_MONITOR',
    roleLabel: 'Gov. Officer',
    screenLabel: '5. Officer Monitor',
    icon: Activity,
    accent: 'text-info border-info bg-info/15',
  },
  {
    id: 'ADMIN_MONITOR',
    roleLabel: 'Admin',
    screenLabel: '6. System Monitor',
    icon: ShieldAlert,
    accent: 'text-danger border-danger bg-danger/15',
  },
];

export const PreviewRoleSwitcher: React.FC = () => {
  const { activeScreen, setActiveScreen, complaints, scenarioSteps } = useComplaintPreview();

  const badgeCount = (screenId: PreviewScreenId): number | null => {
    switch (screenId) {
      case 'CITIZEN_MY_COMPLAINTS':
        return complaints.filter((c) => c.citizen_id === 'preview-citizen-1').length;
      case 'NAGAR_SEVAK_MANAGE':
        return complaints.filter(
          (c) =>
            c.ward_id === 'preview-ward-12' &&
            (c.status === 'SUBMITTED' ||
              c.status === 'UNDER_REVIEW' ||
              c.status === 'WORK_COMPLETED_PENDING_VERIFICATION' ||
              c.status === 'REOPENED'),
        ).length;
      case 'ENGINEER_ASSIGNED':
        return complaints.filter(
          (c) =>
            c.status === 'ASSIGNED' ||
            c.status === 'IN_PROGRESS' ||
            c.status === 'REWORK' ||
            c.status === 'ON_HOLD',
        ).length;
      case 'OFFICER_MONITOR':
        return complaints.filter((c) => c.status !== 'CLOSED' && c.status !== 'REJECTED').length;
      case 'ADMIN_MONITOR':
        return complaints.length;
      default:
        return null;
    }
  };

  const completedCount = scenarioSteps.filter((s) => s.done).length;

  return (
    <div className="space-y-3">
      {/* 6-Screen / 5-Role Switcher */}
      <div className="rounded-2xl border border-line bg-card/90 p-2 shadow-lg">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {SCREEN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeScreen === tab.id;
            const count = badgeCount(tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveScreen(tab.id)}
                className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                  active
                    ? `${tab.accent} shadow-md`
                    : 'border-line/70 bg-page/60 hover:bg-card-muted hover:border-line-strong text-fg-secondary'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-85">
                    {tab.roleLabel}
                  </span>
                  {count !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                        active ? 'bg-page/70 text-fg' : 'bg-card-muted text-fg-muted'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold leading-tight truncate">{tab.screenLabel}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive 10-Step Pothole Scenario Progress Strip */}
      <div className="rounded-2xl border border-line bg-card/80 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="text-xs font-bold text-fg flex items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-primary/15 text-primary text-[11px] font-extrabold">
              10
            </span>
            Interactive End-to-End Pothole Scenario Walkthrough
          </div>
          <span className="text-[11px] font-semibold text-fg-muted">
            {completedCount} of {scenarioSteps.length} steps demonstrated
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {scenarioSteps.map((s, idx) => (
            <React.Fragment key={s.step}>
              <button
                type="button"
                onClick={() => setActiveScreen(s.screen)}
                title={`Jump to ${s.role}: ${s.label}`}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all ${
                  s.done
                    ? 'border-success/40 bg-success/15 text-success'
                    : activeScreen === s.screen
                    ? 'border-primary/50 bg-primary/10 text-primary'
                    : 'border-line bg-page/70 text-fg-muted hover:text-fg'
                }`}
              >
                {s.done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0 opacity-60" />
                )}
                <span>
                  {s.step}. {s.label}
                </span>
              </button>
              {idx < scenarioSteps.length - 1 && (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-fg-muted/50" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
