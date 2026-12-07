import React, { useState, useEffect } from 'react';
import { useRouteSection } from '../../hooks/useRouteSection';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { LoadErrorBanner } from '../../components/common/LoadErrorBanner';
import { Complaint, Announcement } from '../../types';
import { ComplaintCard } from '../../components/complaints/ComplaintCard';
import { ComplaintForm } from '../../components/complaints/ComplaintForm';
import { CitizenFeedbackPanel } from '../../components/feedback/CitizenFeedbackPanel';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import { LiveCivicMap } from '../../components/maps/LazyCivicMap';
import { StatusBadge } from '../../components/common/StatusBadge';
import { wardLabel } from '../../utils/display';
import { useAutoRefresh } from '../../hooks/useAutoRefresh';
import {
  Camera, PlusCircle, Clock, CheckCircle, MapPin,
  Star, MessageSquare, Megaphone, Video, ArrowRight,
  ShieldCheck, RefreshCw, X, AlertTriangle
} from 'lucide-react';

const CITIZEN_SECTIONS: Record<string, 'OVERVIEW' | 'SUBMIT' | 'FEEDBACK'> = { '': 'OVERVIEW', report: 'SUBMIT', feedback: 'FEEDBACK' };

export const CitizenDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [activeView, setActiveView] = useRouteSection('/citizen', CITIZEN_SECTIONS);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [ratingComplaint, setRatingComplaint] = useState<Complaint | null>(null);
  const [starRating, setStarRating] = useState<number>(5);
  const [ratingFeedback, setRatingFeedback] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchCitizenData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [cList, aList] = await Promise.all([
        api.getComplaints({ scope: 'own' }),
        api.getAnnouncements(user?.ward_id || undefined),
      ]);
      setComplaints(cList);
      setAnnouncements(aList);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCitizenData();
  }, []);

  useAutoRefresh(fetchCitizenData);

  const handleRatingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingComplaint) return;

    try {
      await api.rateComplaint(ratingComplaint.id, {
        rating: starRating,
        feedback: ratingFeedback,
        close_complaint: true,
      });
      showToast('success', 'Rating Submitted', 'Thank you! The complaint has been officially closed.');
      // Show the change at once: a re-fetch can be served by an auto-refresh
      // request that started before the rating was saved.
      const ratedId = ratingComplaint.id;
      setComplaints((list) => list.map((c) => (c.id === ratedId ? { ...c, status: 'CLOSED', citizen_rating: starRating } : c)));
      setRatingComplaint(null);
      fetchCitizenData();
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    }
  };

  const totalSubmitted = complaints.length;
  const totalResolved = complaints.filter((c) => c.status === 'RESOLVED' || c.status === 'CLOSED').length;
  const totalInProgress = complaints.filter((c) => c.status === 'IN_PROGRESS' || c.status === 'ASSIGNED' || c.status === 'UNDER_REVIEW').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchCitizenData()} />
      
      {/* Top Banner & Quick Actions */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-card via-primary/15 to-card border border-primary/20 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-wider mb-1">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            Citizen Self-Service Portal • {wardLabel(user?.ward_number, user?.ward_name)}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-fg">
            Welcome, {user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Report civic hazards, track repair timelines in real-time, and rate completed resolutions.
          </p>
        </div>

        <button
          onClick={() => setActiveView(activeView === 'SUBMIT' ? 'OVERVIEW' : 'SUBMIT')}
          className="px-6 py-3 rounded-2xl font-black text-xs sm:text-sm text-primary-fg bg-gradient-to-r from-primary via-info to-success hover:from-primary hover:to-success shadow-glow-cyan flex items-center gap-2 transition-all transform hover:scale-105"
        >
          <Camera className="w-4 h-4" />
          {activeView === 'SUBMIT' ? 'View My Grievances' : 'Report Civic Grievance (Camera + GPS)'}
        </button>
      </div>

      {/* Sub-View: Submit Form */}
      {activeView === 'SUBMIT' && (
        <div className="animate-in fade-in">
          <ComplaintForm
            onSuccess={() => {
              setActiveView('OVERVIEW');
              fetchCitizenData();
            }}
            onCancel={() => setActiveView('OVERVIEW')}
          />
        </div>
      )}

      {/* Sub-View: Feedback to the ward */}
      {activeView === 'FEEDBACK' && <CitizenFeedbackPanel />}

      {/* Sub-View: Overview */}
      {activeView === 'OVERVIEW' && (
        <>
          {/* Quick Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl bg-card/80 border border-line flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase text-fg-muted">Total Grievances</span>
                <div className="text-3xl font-black text-fg mt-1">{totalSubmitted}</div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Clock className="w-6 h-6" />
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-card/80 border border-line flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase text-fg-muted">In Active Resolution</span>
                <div className="text-3xl font-black text-primary mt-1">{totalInProgress}</div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <RefreshCw className="w-6 h-6" />
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-card/80 border border-line flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase text-fg-muted">Successfully Resolved</span>
                <div className="text-3xl font-black text-success mt-1">{totalResolved}</div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-success/10 text-success flex items-center justify-center">
                <CheckCircle className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Grievances List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-fg flex items-center gap-2">
                <Clock className="w-5 h-5 text-primary" />
                My Registered Grievances ({complaints.length})
              </h3>
              <button
                onClick={fetchCitizenData}
                className="text-xs text-primary hover:underline flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>

            {complaints.length === 0 ? (
              <div className="p-12 text-center rounded-3xl bg-card/60 border border-line text-fg-muted">
                <p className="text-sm">You have not submitted any complaints yet.</p>
                <button
                  onClick={() => setActiveView('SUBMIT')}
                  className="mt-4 px-5 py-2.5 rounded-xl font-bold text-xs bg-primary text-primary-fg shadow-glow-cyan"
                >
                  Report First Issue Now
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {complaints.map((c) => (
                  <ComplaintCard
                    key={c.id}
                    complaint={c}
                    onViewDetail={(item) => setSelectedComplaint(item)}
                    onRate={(item) => {
                      setRatingComplaint(item);
                      setStarRating(5);
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Nearby Civic Issues Live Map */}
          <div className="space-y-4 pt-4">
            <h3 className="text-lg font-bold text-fg flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary" />
              {user?.ward_number ? `Ward #${user.ward_number} Map` : 'City Ward Map (Ward not assigned)'}
            </h3>
            <LiveCivicMap wardId={user?.ward_id} />
          </div>
        </>
      )}

      {/* Selected Complaint Detail / Timeline Modal */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-3xl bg-card rounded-3xl border border-primary/30 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto relative space-y-6">
            <button
              onClick={() => setSelectedComplaint(null)}
              className="absolute top-6 right-6 text-fg-muted hover:text-fg p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-bold text-primary bg-primary/15 px-2.5 py-1 rounded border border-primary/30">
                {selectedComplaint.tracking_number}
              </span>
              <StatusBadge status={selectedComplaint.status} type="complaint" />
            </div>

            <div>
              <h2 className="text-xl font-bold text-fg">{selectedComplaint.title}</h2>
              <p className="text-xs text-fg-secondary mt-2 leading-relaxed">{selectedComplaint.description}</p>
            </div>

            {/* Evidence details */}
            {selectedComplaint.evidence && selectedComplaint.evidence.length > 0 && (
              <div className="p-4 rounded-2xl bg-page border border-line space-y-3">
                <h4 className="text-xs font-bold uppercase text-fg-muted">Attached Evidence & Location</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedComplaint.evidence.map((ev) => (
                    <div key={ev.id} className="rounded-xl overflow-hidden bg-card border border-line">
                      <img src={ev.file_url} alt="Evidence" className="w-full h-40 object-cover" />
                      <div className="p-3 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <StatusBadge status={ev.verification_status} type="verification" size="sm" />
                          <span className="text-[10px] text-fg-muted font-mono">
                            {ev.source === 'CAMERA_CAPTURE' ? 'CAMERA' : 'UPLOAD'}
                          </span>
                        </div>
                        {ev.verification_notes && (
                          <p className="text-[10px] text-fg-muted">{ev.verification_notes}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Lifecycle Timeline */}
            <ComplaintTimeline
              status={selectedComplaint.status}
              history={selectedComplaint.status_history}
            />
          </div>
        </div>
      )}

      {/* Citizen Rating Modal */}
      {ratingComplaint && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-card rounded-3xl border border-success/40 shadow-2xl p-6 relative space-y-4">
            <button
              onClick={() => setRatingComplaint(null)}
              className="absolute top-5 right-5 text-fg-muted hover:text-fg p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-success font-bold text-sm">
              <CheckCircle className="w-5 h-5" /> Confirm Resolution & Rate Service
            </div>

            <p className="text-xs text-fg-secondary">
              The municipal team reported resolution for #{ratingComplaint.tracking_number}: "{ratingComplaint.title}". Please rate the quality of work.
            </p>

            <form onSubmit={handleRatingSubmit} className="space-y-4 text-xs">
              <div className="flex items-center justify-center gap-3 py-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setStarRating(star)}
                    className="p-1 hover:scale-125 transition-transform"
                  >
                    <Star
                      className={`w-7 h-7 ${
                        star <= starRating
                          ? 'fill-warning text-warning'
                          : 'text-fg-muted hover:text-warning'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <div>
                <label className="block font-semibold text-fg-secondary mb-1">
                  Citizen Comments & Feedback:
                </label>
                <textarea
                  rows={3}
                  value={ratingFeedback}
                  onChange={(e) => setRatingFeedback(e.target.value)}
                  placeholder="Share feedback on resolution speed, clean-up quality, and worker behavior..."
                  className="w-full px-3 py-2 rounded-xl bg-page border border-line text-fg outline-none focus:border-success"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl font-bold bg-success text-primary-fg hover:bg-success/90 transition-all shadow-glow-emerald"
              >
                Submit Rating & Close Complaint
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
