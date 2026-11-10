import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { LoadErrorBanner } from '../../components/common/LoadErrorBanner';
import {
  Complaint, Project, DevelopmentReel, Announcement,
  CleaningSchedule, CitizenFeedback
} from '../../types';
import { ComplaintCard } from '../../components/complaints/ComplaintCard';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import { DevelopmentReelViewer } from '../../components/reels/DevelopmentReelViewer';
import { ReelUploadModal } from '../../components/reels/ReelUploadModal';
import { WardAnalyticsDashboard } from '../../components/analytics/WardAnalyticsDashboard';
import { LiveCivicMap } from '../../components/maps/LiveCivicMap';
import { StatusBadge } from '../../components/common/StatusBadge';
import { wardLabel, wardShort, orUnavailable } from '../../utils/display';
import {
  Building2, Video, Megaphone, Calendar, MessageSquare,
  Activity, CheckCircle, Clock, PlusCircle, RefreshCw,
  Send, User, Sparkles, MapPin, X
} from 'lucide-react';

export const NagarSevakDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'COMPLAINTS' | 'PROJECTS' | 'REELS' | 'CLEANING' | 'ANNOUNCEMENTS' | 'FEEDBACK' | 'ANALYTICS'>('OVERVIEW');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [cleaningSchedules, setCleaningSchedules] = useState<CleaningSchedule[]>([]);
  const [feedbacks, setFeedbacks] = useState<CitizenFeedback[]>([]);
  const [isReelModalOpen, setIsReelModalOpen] = useState(false);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  // Response to citizen feedback
  const [replyFeedbackId, setReplyFeedbackId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState<string>('');

  // New announcement state
  const [showNewAnnouncement, setShowNewAnnouncement] = useState(false);
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnContent, setNewAnnContent] = useState('');
  const [newAnnPriority, setNewAnnPriority] = useState('NORMAL');

  // Status transition state
  const [transitionStatus, setTransitionStatus] = useState<string>('UNDER_REVIEW');
  const [statusRemarks, setStatusRemarks] = useState<string>('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchWardData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [c, p, a, cs, f] = await Promise.all([
        api.getComplaints({ ward_id: user?.ward_id || undefined }),
        api.getProjects({ ward_id: user?.ward_id || undefined }),
        api.getAnnouncements(user?.ward_id || undefined),
        api.getCleaningSchedules(user?.ward_id || undefined),
        api.getFeedback(user?.ward_id || undefined),
      ]);
      setComplaints(c);
      setProjects(p);
      setAnnouncements(a);
      setCleaningSchedules(cs);
      setFeedbacks(f);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWardData();
  }, [user]);

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAnnouncement({
        title: newAnnTitle.trim(),
        content: newAnnContent.trim(),
        ward_id: user?.ward_id,
        priority: newAnnPriority,
      });
      showToast('success', 'Announcement Published', `Published to ${user?.ward_number ? `Ward ${user.ward_number}` : 'your ward'} citizen feeds.`);
      setShowNewAnnouncement(false);
      setNewAnnTitle('');
      setNewAnnContent('');
      fetchWardData();
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    }
  };

  const handleReplyFeedback = async (feedbackId: string) => {
    if (!replyText.trim()) return;
    try {
      await api.respondToFeedback(feedbackId, replyText.trim());
      showToast('success', 'Response Sent', 'Official response posted to citizen feedback.');
      setReplyFeedbackId(null);
      setReplyText('');
      fetchWardData();
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    }
  };

  const handleUpdateComplaintStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    setIsUpdatingStatus(true);
    try {
      const updated = await api.updateComplaintStatus(selectedComplaint.id, {
        status: transitionStatus as any,
        remarks: statusRemarks.trim() || `Status moved to ${transitionStatus} by Nagar Sevak.`,
      });
      showToast('success', 'Grievance Updated', `Complaint moved to ${transitionStatus}.`);
      setSelectedComplaint(updated);
      setStatusRemarks('');
      fetchWardData();
    } catch (err: any) {
      showToast('error', 'Update Failed', err.message);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchWardData()} />
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 border border-amber-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider mb-1">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            Elected Representative Dashboard • {wardLabel(user?.ward_number, user?.ward_name)}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Nagar Sevak: {user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Scoped to {wardShort(user?.ward_number)}. Manage infrastructure, publish reels, and monitor sanitation.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsReelModalOpen(true)}
            className="px-5 py-2.5 rounded-2xl font-bold text-xs bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-glow-cyan flex items-center gap-1.5 hover:from-cyan-300"
          >
            <Video className="w-4 h-4" /> Post Development Reel
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800">
        {[
          { id: 'OVERVIEW', label: 'Ward Overview', icon: Activity },
          { id: 'COMPLAINTS', label: `Complaints (${complaints.length})`, icon: Clock },
          { id: 'PROJECTS', label: `Projects (${projects.length})`, icon: Building2 },
          { id: 'REELS', label: 'Development Reels', icon: Video },
          { id: 'ANNOUNCEMENTS', label: 'Announcements', icon: Megaphone },
          { id: 'CLEANING', label: 'Sanitation Schedules', icon: Calendar },
          { id: 'FEEDBACK', label: `Citizen Feedback (${feedbacks.length})`, icon: MessageSquare },
          { id: 'ANALYTICS', label: 'Ward Intelligence', icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 ${
                isActive
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* View: Overview */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-8">
          <WardAnalyticsDashboard wardId={user?.ward_id || undefined} />

          <div className="space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-amber-400" />
              {wardShort(user?.ward_number)} Operations Map
            </h3>
            <LiveCivicMap wardId={user?.ward_id} />
          </div>
        </div>
      )}

      {/* View: Complaints */}
      {activeTab === 'COMPLAINTS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">
              {wardShort(user?.ward_number)} Grievance Worklist
            </h3>
            <button onClick={fetchWardData} className="text-xs text-amber-400 hover:underline flex items-center gap-1">
              <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {complaints.map((c) => (
              <ComplaintCard
                key={c.id}
                complaint={c}
                onViewDetail={(item) => setSelectedComplaint(item)}
              />
            ))}
          </div>
        </div>
      )}

      {/* View: Projects */}
      {activeTab === 'PROJECTS' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white">
            {wardShort(user?.ward_number)} Capital Works & Development Projects
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {projects.map((p) => (
              <div key={p.id} className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-cyan-400">{p.code}</span>
                  <StatusBadge status={p.status} type="project" />
                </div>
                <h4 className="text-base font-bold text-white">{p.title}</h4>
                <p className="text-xs text-slate-400">{p.description}</p>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Progress:</span>
                    <span className="font-bold text-cyan-400">{p.progress_pct}%</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-cyan-400 h-full rounded-full" style={{ width: `${p.progress_pct}%` }} />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-800">
                  <span>Budget: ₹{(p.budget_inr / 100000).toFixed(1)} Lakhs</span>
                  <span>Contractor: {orUnavailable(p.contractor_name)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View: Reels */}
      {activeTab === 'REELS' && (
        <DevelopmentReelViewer
          initialWardId={user?.ward_id || undefined}
          onOpenUpload={() => setIsReelModalOpen(true)}
        />
      )}

      {/* View: Announcements */}
      {activeTab === 'ANNOUNCEMENTS' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">{wardShort(user?.ward_number)} Announcements</h3>
            <button
              onClick={() => setShowNewAnnouncement(!showNewAnnouncement)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 flex items-center gap-1.5"
            >
              <PlusCircle className="w-4 h-4" /> Create Broadcast
            </button>
          </div>

          {showNewAnnouncement && (
            <form onSubmit={handlePostAnnouncement} className="p-5 rounded-2xl bg-slate-900 border border-amber-500/40 space-y-3 text-xs">
              <h4 className="font-bold text-sm text-white">Publish Ward Broadcast</h4>
              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Title:</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tree Pruning & Pre-Monsoon Drain Clearance Drive"
                  value={newAnnTitle}
                  onChange={(e) => setNewAnnTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Content Details:</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Full announcement text..."
                  value={newAnnContent}
                  onChange={(e) => setNewAnnContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-amber-400"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewAnnouncement(false)}
                  className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg font-bold bg-amber-500 text-slate-950 hover:bg-amber-400"
                >
                  Publish Now
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-white">{a.title}</h4>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    {a.priority}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{a.content}</p>
                <div className="text-[10px] text-slate-500 pt-1">
                  Published: {new Date(a.publish_date).toLocaleDateString()} by {a.author_name}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View: Sanitation Schedules */}
      {activeTab === 'CLEANING' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white">{wardShort(user?.ward_number)} Sanitation & Waste Cleaning Schedule</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cleaningSchedules.map((cs) => (
              <div key={cs.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-white">{cs.area_name}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950 text-cyan-400 border border-cyan-800">
                    {cs.status}
                  </span>
                </div>
                <div className="text-slate-300">{cs.service_type}</div>
                <div className="flex items-center justify-between text-slate-400 text-[11px] pt-2 border-t border-slate-800">
                  <span>⏰ {cs.start_time} - {cs.end_time}</span>
                  <span>Team: {cs.assigned_team}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View: Feedback */}
      {activeTab === 'FEEDBACK' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white">{wardShort(user?.ward_number)} Citizen Feedback & Redressal</h3>
          <div className="space-y-3">
            {feedbacks.map((f) => (
              <div key={f.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-white">{f.title}</span>
                  <span className="text-amber-400 font-bold">★ {f.rating}/5</span>
                </div>
                <p className="text-slate-300">{f.comment}</p>
                <div className="text-[10px] text-slate-500">By: {f.citizen_name}</div>

                {f.official_response ? (
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-cyan-300 text-[11px]">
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
                          placeholder="Type official response..."
                          className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-amber-400 text-xs"
                        />
                        <button
                          onClick={() => handleReplyFeedback(f.id)}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-bold"
                        >
                          Send
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setReplyFeedbackId(f.id)}
                        className="text-xs text-amber-400 hover:underline mt-1"
                      >
                        + Post Official Response
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* View: Analytics */}
      {activeTab === 'ANALYTICS' && (
        <WardAnalyticsDashboard wardId={user?.ward_id || undefined} />
      )}

      {/* Reel Upload Modal */}
      <ReelUploadModal
        isOpen={isReelModalOpen}
        onClose={() => setIsReelModalOpen(false)}
        onSuccess={fetchWardData}
      />

      {/* Complaint Detail Modal */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-3xl bg-slate-900 rounded-3xl border border-cyan-500/30 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto relative space-y-6">
            <button
              onClick={() => setSelectedComplaint(null)}
              className="absolute top-6 right-6 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-bold text-cyan-400 bg-cyan-950 px-2.5 py-1 rounded border border-cyan-800">
                {selectedComplaint.tracking_number}
              </span>
              <StatusBadge status={selectedComplaint.status} type="complaint" />
            </div>

            {/* Status Transition & Approval Form */}
            <form onSubmit={handleUpdateComplaintStatus} className="p-5 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-3 text-xs">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-amber-400" />
                Ward Action & Verification Panel
              </h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Workflow Action / Next Status:</label>
                  <select
                    value={transitionStatus}
                    onChange={(e) => setTransitionStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white outline-none focus:border-amber-400"
                  >
                    <option value="UNDER_REVIEW">Verify / Under Ward Review</option>
                    <option value="ASSIGNED">Assign to Engineering / Dept Crew</option>
                    <option value="IN_PROGRESS">Dispatch On-Site / In Progress</option>
                    <option value="RESOLVED">Approve & Mark Resolved</option>
                    <option value="ON_HOLD">Put On Hold (Awaiting Resources)</option>
                    <option value="REJECTED">Reject Grievance</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Official Remarks / Dispatch Note:</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Verified on site. Dispatched Road repair crew for rapid patch."
                    value={statusRemarks}
                    onChange={(e) => setStatusRemarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isUpdatingStatus}
                  className="px-5 py-2.5 rounded-xl font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 flex items-center gap-1.5 shadow-md disabled:opacity-50"
                >
                  {isUpdatingStatus ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                  Execute Ward Action
                </button>
              </div>
            </form>

            <ComplaintTimeline
              status={selectedComplaint.status}
              history={selectedComplaint.status_history}
            />
          </div>
        </div>
      )}
    </div>
  );
};
