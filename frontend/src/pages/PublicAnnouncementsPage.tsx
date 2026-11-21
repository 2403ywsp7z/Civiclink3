import React, { useState } from 'react';
import { Announcement } from '../types';
import { usePagedList } from '../hooks/usePagedList';
import { useWards } from '../hooks/useWards';
import { Pagination } from '../components/common/Pagination';
import { SkeletonList } from '../components/common/Skeleton';
import { LoadErrorBanner } from '../components/common/LoadErrorBanner';
import { Megaphone, Pin, Clock, MapPin, RefreshCw } from 'lucide-react';

const PAGE_SIZE = 10;

export const PublicAnnouncementsPage: React.FC = () => {
  const { wards } = useWards();
  const [selectedWardId, setSelectedWardId] = useState<string>('');
  const list = usePagedList<Announcement>('/announcements', { ward_id: selectedWardId || undefined }, PAGE_SIZE);
  const announcements = list.items;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <LoadErrorBanner message={list.error} onRetry={list.reload} />
      {/* Header Banner */}
      <div className="p-8 rounded-3xl bg-gradient-to-r from-card via-primary/15 to-card border border-primary/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-wider mb-1">
            <Megaphone className="w-4 h-4" />
            Official Municipal Broadcasts & Citizen Alerts
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-fg">
            Civic Announcements
          </h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1 max-w-2xl">
            Citywide notifications, water maintenance schedules, waste segregation guidelines, and ward updates.
          </p>
        </div>

        {/* Filter by Ward */}
        <div>
          <select
            value={selectedWardId}
            onChange={(e) => setSelectedWardId(e.target.value)}
            className="px-4 py-2.5 rounded-2xl bg-page border border-line text-fg text-xs font-bold outline-none focus:border-primary"
          >
            <option value="">All Announcements (Citywide + Wards)</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                Ward #{w.ward_number}: {w.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Announcements List */}
      <div className="space-y-4 max-w-4xl mx-auto">
        {list.isLoading && <SkeletonList rows={3} label="Loading announcements" />}
        {!list.isLoading && !list.error && announcements.length === 0 && (
          <div className="col-span-full p-10 rounded-2xl bg-card/60 border border-line text-center text-xs text-fg-muted">
            No announcements have been published yet.
          </div>
        )}
        {!list.isLoading && announcements.map((a) => (
          <div
            key={a.id}
            className={`p-6 rounded-3xl border shadow-xl space-y-3 transition-all ${
              a.is_pinned
                ? 'bg-card/90 border-primary/50 ring-1 ring-primary/30'
                : 'bg-card/70 border-line'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {a.is_pinned && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-primary/15 text-primary border border-primary/40 flex items-center gap-1">
                    <Pin className="w-3 h-3" /> Pinned
                  </span>
                )}
                {a.ward_number ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-card-muted text-fg-secondary">
                    Ward #{a.ward_number}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-info/15 text-info border border-info/30">
                    Citywide Broadcast
                  </span>
                )}
              </div>

              <span className="text-[10px] font-mono text-fg-muted">
                {new Date(a.publish_date).toLocaleDateString()}
              </span>
            </div>

            <h3 className="text-base font-bold text-fg">{a.title}</h3>
            <p className="text-xs text-fg-secondary leading-relaxed">{a.content}</p>

            <div className="text-[11px] text-fg-muted pt-2 border-t border-line/80 flex items-center justify-between">
              <span>Author: {a.author_name || 'Data unavailable'}</span>
              <span className="text-primary font-semibold">{a.department_name || 'Department not specified'}</span>
            </div>
          </div>
        ))}
        <Pagination page={list.page} pageCount={list.pageCount} total={list.total} pageSize={list.pageSize}
          onPageChange={list.setPage} noun="announcements" />
      </div>
    </div>
  );
};
