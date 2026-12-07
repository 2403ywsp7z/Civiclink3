import React from 'react';
import {
  AlertTriangle, GitBranch, Radio, RotateCcw, Sparkles
} from 'lucide-react';
import { useComplaintPreview } from '../complaintPreviewStore';

interface PreviewBannerProps {
  onOpenWorkflow: () => void;
}

export const PreviewBanner: React.FC<PreviewBannerProps> = ({ onOpenWorkflow }) => {
  const { activeComplaint, resetPreview, complaints } = useComplaintPreview();

  return (
    <div className="rounded-2xl border border-warning/40 bg-gradient-to-r from-warning/15 via-card to-primary/10 px-4 py-3 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <span className="mt-0.5 sm:mt-0 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/20 text-warning border border-warning/40">
            <AlertTriangle className="w-4 h-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-warning">
                Interactive UI Preview Mode
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 border border-primary/30 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                <Radio className="w-3 h-3 animate-pulse" />
                Live Cross-Dashboard Sync (Local State)
              </span>
            </div>
            <p className="text-xs text-fg-secondary mt-0.5">
              Simulated workflow for review only — changes are <strong className="text-fg">not</strong> saved to Supabase or the production database. Total preview records: {complaints.length}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeComplaint && (
            <div className="rounded-xl bg-page/90 border border-primary/40 px-3 py-1.5 text-xs flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span className="text-fg-muted">Active ID:</span>
              <span className="font-mono font-bold text-primary">{activeComplaint.tracking_number}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenWorkflow}
            className="inline-flex items-center gap-1.5 rounded-xl border border-info/40 bg-info/15 px-3 py-1.5 text-xs font-bold text-info hover:bg-info/25 transition-colors"
          >
            <GitBranch className="w-3.5 h-3.5" />
            Workflow Diagram
          </button>

          <button
            type="button"
            onClick={resetPreview}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-card-muted px-3 py-1.5 text-xs font-semibold text-fg-secondary hover:text-fg hover:bg-line transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Preview
          </button>
        </div>
      </div>
    </div>
  );
};
