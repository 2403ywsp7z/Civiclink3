import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/** Visible error state so a failed request is never mistaken for "no data". */
export const LoadErrorBanner: React.FC<{ message: string | null; onRetry?: () => void }> = ({ message, onRetry }) => {
  if (!message) return null;
  return (
    <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-3">
      <span className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
        Data could not be loaded: {message}
      </span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      )}
    </div>
  );
};
