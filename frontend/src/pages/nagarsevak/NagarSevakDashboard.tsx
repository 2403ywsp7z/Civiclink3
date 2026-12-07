import React, { useState, useEffect } from 'react';
import { useRouteSection } from '../../hooks/useRouteSection';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { LoadErrorBanner } from '../../components/common/LoadErrorBanner';
import {
  Complaint, Project, Announcement,
  CleaningSchedule, CitizenFeedback, User as AppUser
} from '../../types';
import { ComplaintCard } from '../../components/complaints/ComplaintCard';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import { DevelopmentReelViewer } from '../../components/reels/DevelopmentReelViewer';
import { ReelUploadModal } from '../../components/reels/ReelUploadModal';
import { WardAnalyticsDashboard } from '../../components/analytics/WardAnalyticsDashboard';
import { LiveCivicMap } from '../../components/maps/LazyCivicMap';
import { StatusBadge } from '../../components/common/StatusBadge';
import { wardLabel, wardShort, orUnavailable } from '../../utils/display';
import { Video, CheckCircle, RefreshCw, PlusCircle, MapPin, X } from 'lucide-react';
import { usePagedList, type PagedListState } from '../../hooks/usePagedList';
import { Pagination } from '../../components/common/Pagination';
import { SkeletonList } from '../../components/common/Skeleton';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';

type NsSection = 'OVERVIEW' | 'COMPLAINTS' | 'PROJECTS' | 'REELS' | 'CLEANING' | 'ANNOUNCEMENTS' | 'FEEDBACK' | 'ANALYTICS';
const NS_SECTIONS: Record<string, NsSection> = {
  '': 'OVERVIEW', complaints: 'COMPLAINTS', projects: 'PROJECTS', reels: 'REELS',
  cleaning: 'CLEANING', announcements: 'ANNOUNCEMENTS', feedback: 'FEEDBACK', analytics: 'ANALYTICS',
};

// Next steps a Nagar Sevak may take, by current status.
// (Officer verifies first, then Nagar Sevak assigns an engineer.)
// Matches backend complaint_workflow.py exactly.
const NS_NEXT: Record<string, string[]> = {
  VERIFIED_BY_OFFICER: ['ASSIGNED', 'ON_HOLD'],
  ASSIGNED: ['ASSIGNED'], // change engineer
  REWORK: ['ASSIGNED'],
  ON_HOLD: ['ASSIGNED'],
};
const NS_LABEL: Record<string, string> = {
  ASSIGNED: 'Assign to an engineer',
  ON_HOLD: 'Put on hold',
};

/** Loading / error / empty / no-ward states for a paginated ward list. */
const ListStatus: React.FC<{ list: PagedListState<unknown>; hasWard: boolean; empty: string; label: string }> = ({ list, hasWard, empty, label }) => {
  if (!hasWard) {
    return (
      <p className="rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm text-fg">
        No ward is assigned to your account, so there is nothing to show. Ask an administrator to assign your ward.
      </p>
    );
  }
  if (list.isLoading) return <SkeletonList rows={2} label={label} />;
  if (list.error) return <LoadErrorBanner message={list.error} onRetry={list.reload} />;
  if (list.items.length === 0) {
    return <p className="rounded-2xl border border-line bg-card p-6 text-center text-sm text-fg-muted">{empty}</p>;
  }
  return null;
};

export const NagarSevakDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [activeTab] = useRouteSection('/nagarsevak', NS_SECTIONS);
  const wardId = user?.ward_id || undefined;
  const annList = usePagedList<Announcement>('/announcements', { ward_id: wardId }, 10, activeTab === 'ANNOUNCEMENTS' && !!wardId);
  const cleaningList = usePagedList<CleaningSchedule>('/cleaning', { ward_id: wardId }, 12, activeTab === 'CLEANING' && !!wardId);
  const feedbackList = usePagedList<CitizenFeedback>('/feedback', { ward_id: wardId }, 10, activeTab === 'FEEDBACK' && !!wardId);
  const announcements = annList.items;
  const cleaningSchedules = cleaningList.items;
  const feedbacks = feedbackList.items;

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [isReelModalOpen, setIsReelModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  const [replyFeedbackId, setReplyFeedbackId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<string>('');

  const [showNewAnnouncement, setShowNewAnnouncement] = useState(false);
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnContent, setNewAnnContent] = useState('');
  const [newAnnPriority] = useState('NORMAL');

  const [transitionStatus, setTransitionStatus] = useState<string>('');
  const [statusRemarks, setStatusRemarks] = useState<string>('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);

  const [engineers, setEngineers] = useState<AppUser[]>([]);
  const [engineerId, setEngineerId] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchWardData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [c, p] = await Promise.all([
        api.getComplaints({ ward_id: user?.ward_id || undefined }),
        api.getProjects({ ward_id: user?.ward_id || undefined }),
      ]);
      setComplaints(c);
      setProjects(p);
    } catch (e: any) {
      setLoadError(e?.message || 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWardData();
  }, [user]);

  useAutoRefresh(fetchWardData);

  const openComplaint = (c: Complaint) => {
    setSelectedComplaint(c);
    // The list copy has no status history; load the full record for the timeline.
    api.getComplaint(c.id).then(setSelectedComplaint).catch(() => {});
    setTransitionStatus((NS_NEXT[c.status] ?? [])[0] ?? '');
    setStatusRemarks('');
    setEngineerId(c.assigned_engineer_id || '');
    api.getUsers({ role: 'ENGINEER' })
      .then((list: AppUser[]) =>
        setEngineers(
          list.filter(
            (u) => u.is_active && (!c.department_id || !u.department_id || u.department_id === c.department_id)
          )
        )
      )
      .catch(() => setEngineers([]));
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAnnouncement({
        title: newAnnTitle.trim(),
        content: newAnnContent.trim(),
        ward_id: user?.ward_id,
        priority: newAnnPriority,
      });
      showToast('success', 'Announcement published', `Published to ${user?.ward_number ? `Ward ${user.ward_number}` : 'your ward'} citizen feeds.`);
      setShowNewAnnouncement(false);
      setNewAnnTitle('');
      setNewAnnContent('');
      annList.reload();
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    }
  };

  const handleReplyFeedback = async (feedbackId: string) => {
    if (!replyText.trim()) return;
    try {
      await api.respondToFeedback(feedbackId, replyText.trim());
      showToast('success', 'Response sent', 'Your response has been posted.');
      setReplyFeedbackId(null);
      setReplyText('');
      feedbackList.reload();
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    }
  };

  const handleUpdateComplaintStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint || !transitionStatus) return;
    if (transitionStatus === 'ASSIGNED' && !engineerId) {
      showToast('error', 'Engineer needed', 'Please choose an engineer.');
      return;
    }
    setIsUpdatingStatus(true);
    try {
      const updated = await api.updateComplaintStatus(selectedComplaint.id, {
        status: transitionStatus as any,
        remarks: statusRemarks.trim(),
        ...(transitionStatus === 'ASSIGNED' ? { assigned_engineer_id: engineerId } : {}),
      });
      showToast('success', 'Complaint updated', 'The complaint has moved to the next step.');
      setSelectedComplaint(updated);
      setTransitionStatus((NS_NEXT[updated.status] ?? [])[0] ?? '');
      setStatusRemarks('');
      fetchWardData();
    } catch (err: any) {
      showToast('error', 'Update failed', err.message);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const modalOptions = selectedComplaint ? NS_NEXT[selectedComplaint.status] ?? [] : [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchWardData()} />

      {/* Header */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-card via-warning/15 to-card border border-warning/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-warning uppercase tracking-wider mb-1">
            <span className="w-2 h-2 rounded-full bg-warning animate-pulse" />
            Elected Representative Dashboard • {wardLabel(user?.ward_number, user?.ward_name)}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-fg">Nagar Sevak: {user?.full_name}</h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Scoped to {wardShort(user?.ward_number)}. Manage complaints, publish reels, and monitor sanitation.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsReelModalOpen(true)}
            className="px-5 py-2.5 rounded-2xl font-bold text-xs bg-gradient-to-r from-primary to-success text-primary-fg shadow-glow-cyan flex items-center gap-1.5 hover:from-primary"
          >
            <Video className="w-4 h-4" /> Post Development Reel
          </button>
        </div>
      </div>

      {/* Overview */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-8">
          <WardAnalyticsDashboard wardId={user?.ward_id || undefined} />
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-fg flex items-center gap-2">
              <MapPin className="w-5 h-5 text-warning" />
              {wardShort(user?.ward_number)} Operations Map
            </h3>
            <LiveCivicMap wardId={user?.ward_id} />
          </div>
        </div>
      )}

      {/* Complaints */}
      {activeTab === 'COMPLAINTS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-fg">{wardShort(user?.ward_number)} Complaints</h3>
            <button onClick={fetchWardData} className="text-xs text-warning hover:underline flex items-center gap-1">
              <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          {!isLoading && complaints.length === 0 && (
            <p className="rounded-2xl border border-line bg-card p-6 text-center text-sm text-fg-muted">
              No complaints in your ward yet.
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {complaints.map((c) => (
              <ComplaintCard key={c.id} complaint={c} onViewDetail={openComplaint} />
            ))}
          </div>
        </div>
      )}

      {/* Projects */}
      {activeTab === 'PROJECTS' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-fg">{wardShort(user?.ward_number)} Development Projects</h3>
          {!isLoading && projects.length === 0 && (
            <p className="rounded-2xl border border-line bg-card p-6 text-center text-sm text-fg-muted">
              No projects in your ward yet.
            </p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {projects.map((p) => (
              <div key={p.id} className="p-5 rounded-2xl bg-card border border-line space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-primary">{p.code}</span>
                  <StatusBadge status={p.status} type="project" />
                </div>
                <h4 className="text-base font-bold text-fg">{p.title}</h4>
                <p className="text-xs text-fg-muted">{p.description}</p>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-fg-secondary">
                    <span>Progress:</span>
                    <span className="font-bold text-primary">{p.progress_pct}%</span>
                  </div>
                  <div className="w-full bg-card-muted h-2 rounded-full overflow-hidden">
                    <div className="bg-primary h-full rounded-full" style={{ width: `${p.progress_pct}%` }} />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-fg-muted pt-2 border-t border-line">
                  <span>Budget: ₹{(p.budget_inr / 100000).toFixed(1)} Lakhs</span>
                  <span>Contractor: {orUnavailable(p.contractor_name)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reels */}
      {activeTab === 'REELS' && (
        <DevelopmentReelViewer
          initialWardId={user?.ward_id || undefined}
          onOpenUpload={() => setIsReelModalOpen(true)}
        />
      )}

      {/* Announcements */}
      {activeTab === 'ANNOUNCEMENTS' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-fg">{wardShort(user?.ward_number)} Announcements</h3>
            <button
              onClick={() => setShowNewAnnouncement(!showNewAnnouncement)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-warning text-primary-fg hover:bg-warning/90 flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" /> Create Broadcast
            </button>
          </div>

          {showNewAnnouncement && (
            <form onSubmit={handlePostAnnouncement} className="p-5 rounded-2xl bg-card border border-warning/40 space-y-3 text-xs">
              <h4 className="font-bold text-sm text-fg">Publish Ward Broadcast</h4>
              <div>
                <label className="block text-fg-secondary mb-1 font-semibold">Title:</label>
                <input
                  type="text"
                  required
                  value={newAnnTitle}
                  onChange={(e) => setNewAnnTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-page border border-line text-fg outline-none focus:border-warning"
                />
              </div>
              <div>
                <label className="block text-fg-secondary mb-1 font-semibold">Details:</label>
                <textarea
                  rows={3}
                  required
                  value={newAnnContent}
                  onChange={(e) => setNewAnnContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-page border border-line text-fg outline-none focus:border-warning"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewAnnouncement(false)} className="px-4 py-2 rounded-lg bg-card-muted text-fg-secondary">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2 rounded-lg font-bold bg-warning text-primary-fg hover:bg-warning/90">
                  Publish Now
                </button>
              </div>
            </form>
          )}

          <ListStatus list={annList} hasWard={!!wardId} empty="No announcements have been published for your ward yet." label="Loading announcements" />
          <div className="space-y-3">
            {!annList.isLoading && announcements.map((a) => (
              <div key={a.id} className="p-4 rounded-2xl bg-card border border-line space-y-1">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-fg">{a.title}</h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-card-muted text-fg-secondary">{a.priority}</span>
                </div>
                <p className="text-xs text-fg-secondary">{a.content}</p>
                <div className="text-[10px] text-fg-muted pt-1">
                  Published: {new Date(a.publish_date).toLocaleDateString()} by {a.author_name}
                </div>
              </div>
            ))}
          </div>
          <Pagination page={annList.page} pageCount={annList.pageCount} total={annList.total} pageSize={annList.pageSize} onPageChange={annList.setPage} noun="announcements" />
        </div>
      )}

      {/* Cleaning */}
      {activeTab === 'CLEANING' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-fg">{wardShort(user?.ward_number)} Cleaning Schedule</h3>
          <ListStatus list={cleaningList} hasWard={!!wardId} empty="No cleaning schedules have been added for your ward yet." label="Loading cleaning schedules" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {!cleaningList.isLoading && cleaningSchedules.map((cs) => (
              <div key={cs.id} className="p-4 rounded-2xl bg-card border border-line space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-fg">{cs.area_name}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/15 text-primary border border-primary/30">{cs.status}</span>
                </div>
                <div className="text-fg-secondary">{cs.service_type}</div>
                <div className="flex items-center justify-between text-fg-muted text-[11px] pt-2 border-t border-line">
                  <span>{cs.start_time} - {cs.end_time}</span>
                  <span>Team: {cs.assigned_team}</span>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={cleaningList.page} pageCount={cleaningList.pageCount} total={cleaningList.total} pageSize={cleaningList.pageSize} onPageChange={cleaningList.setPage} noun="schedules" />
        </div>
      )}

      {/* Feedback */}
      {activeTab === 'FEEDBACK' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-fg">{wardShort(user?.ward_number)} Citizen Feedback</h3>
          <ListStatus list={feedbackList} hasWard={!!wardId} empty="No citizen feedback has been submitted for your ward yet." label="Loading feedback" />
          <div className="space-y-3">
            {!feedbackList.isLoading && feedbacks.map((f) => (
              <div key={f.id} className="p-4 rounded-2xl bg-card border border-line space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-fg">{f.title}</span>
                  <span className="text-warning font-bold">★ {f.rating}/5</span>
                </div>
                <p className="text-fg-secondary">{f.comment}</p>
                <div className="text-[10px] text-fg-muted">By: {f.citizen_name}</div>

                {f.official_response ? (
                  <div className="p-2.5 rounded-xl bg-page border border-line text-primary text-[11px]">
                    <b>Official Response:</b> {f.official_response}
                  </div>
                ) : (
                  <div>
                    {replyFeedbackId === f.id ? (
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Type your response..."
                          className="flex-1 px-3 py-1.5 rounded-xl bg-page border border-line text-fg outline-none focus:border-warning text-xs"
                        />
                        <button onClick={() => handleReplyFeedback(f.id)} className="px-3 py-1.5 rounded-xl bg-warning text-primary-fg font-bold">
                          Send
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => setReplyFeedbackId(f.id)} className="text-xs text-warning hover:underline mt-1">
                        + Post Official Response
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <Pagination page={feedbackList.page} pageCount={feedbackList.pageCount} total={feedbackList.total} pageSize={feedbackList.pageSize} onPageChange={feedbackList.setPage} noun="feedback entries" />
        </div>
      )}

      {/* Analytics */}
      {activeTab === 'ANALYTICS' && <WardAnalyticsDashboard wardId={user?.ward_id || undefined} />}

      <ReelUploadModal isOpen={isReelModalOpen} onClose={() => setIsReelModalOpen(false)} onSuccess={fetchWardData} />

      {/* Complaint detail + action */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-3xl bg-card rounded-3xl border border-primary/30 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto relative space-y-6">
            <button onClick={() => setSelectedComplaint(null)} className="absolute top-6 right-6 text-fg-muted hover:text-fg p-1">
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-bold text-primary bg-primary/15 px-2.5 py-1 rounded border border-primary/30">
                {selectedComplaint.tracking_number}
              </span>
              <StatusBadge status={selectedComplaint.status} type="complaint" />
            </div>

            <div className="space-y-1">
              <h3 className="text-lg font-bold text-fg">{selectedComplaint.title}</h3>
              <p className="text-xs text-fg-secondary">{selectedComplaint.description}</p>
            </div>

            {modalOptions.length === 0 ? (
              <p className="rounded-2xl border border-line bg-page p-4 text-xs text-fg-muted">
                No action is needed from you at this step. The complaint is with another role.
              </p>
            ) : (
              <form onSubmit={handleUpdateComplaintStatus} className="p-5 rounded-2xl bg-page border border-warning/30 space-y-3 text-xs">
                <h4 className="font-bold text-sm text-fg flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-warning" /> Ward action
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-fg-secondary mb-1 font-semibold">Next step:</label>
                    <select
                      value={transitionStatus}
                      onChange={(e) => setTransitionStatus(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-card border border-line text-fg outline-none focus:border-warning"
                    >
                      {modalOptions.map((s) => (
                        <option key={s} value={s}>
                          {s === 'ASSIGNED' && selectedComplaint.status === 'ASSIGNED'
                            ? 'Change engineer'
                            : (NS_LABEL[s] ?? s)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {transitionStatus === 'ASSIGNED' && (
                    <div>
                      <label className="block text-fg-secondary mb-1 font-semibold">Engineer:</label>
                      <select
                        required
                        value={engineerId}
                        onChange={(e) => setEngineerId(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-card border border-line text-fg outline-none focus:border-warning"
                      >
                        <option value="">Choose an engineer</option>
                        {engineers.map((u) => (
                          <option key={u.id} value={u.id}>{u.full_name}</option>
                        ))}
                      </select>
                      {engineers.length === 0 && <p className="mt-1 text-fg-muted">No engineer found for this department.</p>}
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <label className="block text-fg-secondary mb-1 font-semibold">Remarks:</label>
                    <input
                      type="text"
                      required
                      value={statusRemarks}
                      onChange={(e) => setStatusRemarks(e.target.value)}
                      placeholder="Short note for the next person"
                      className="w-full px-3 py-2 rounded-xl bg-card border border-line text-fg outline-none focus:border-warning"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isUpdatingStatus}
                    className="px-5 py-2.5 rounded-xl font-bold bg-warning text-primary-fg hover:bg-warning/90 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {isUpdatingStatus ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                    Confirm
                  </button>
                </div>
              </form>
            )}

            <ComplaintTimeline status={selectedComplaint.status} history={selectedComplaint.status_history} />
          </div>
        </div>
      )}
    </div>
  );
};