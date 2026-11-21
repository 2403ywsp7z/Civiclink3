import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  /** e.g. "announcements" */
  noun?: string;
}

/** Previous/next pager with a "Showing 1-20 of 57" summary. Hidden when everything fits on one page. */
export const Pagination: React.FC<PaginationProps> = ({ page, pageCount, total, pageSize, onPageChange, noun = 'results' }) => {
  if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const btn =
    'inline-flex h-11 min-w-[44px] items-center justify-center gap-1 rounded-lg border border-line-strong px-3 text-sm font-medium text-fg hover:bg-card-muted disabled:cursor-not-allowed disabled:opacity-50';
  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-fg-secondary" aria-live="polite">
        Showing {from}–{to} of {total} {noun}
      </p>
      <div className="flex items-center gap-2">
        <button type="button" className={btn} onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous
        </button>
        <span className="px-2 text-sm text-fg-secondary">Page {page} of {pageCount}</span>
        <button type="button" className={btn} onClick={() => onPageChange(page + 1)} disabled={page >= pageCount}>
          Next <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};
