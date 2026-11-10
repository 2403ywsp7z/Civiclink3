import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { LoadErrorBanner } from '../../components/common/LoadErrorBanner';
import { Complaint, ComplaintStatus } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { wardShort } from '../../utils/display';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import {
  ShieldAlert, Clock, CheckCircle, AlertTriangle, User,
  PlayCircle, RefreshCw, X, ShieldCheck, ArrowRight, Filter
} from 'lucide-react';

export const OfficerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [transitionStatus, setTransitionStatus] = useState<ComplaintStatus>('IN_PROGRESS');
  const [remarks, setRemarks] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);

  const fetchComplaints = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getComplaints({
        department_id: user?.department_id || undefined,
        status: statusFilter || undefined,
      });
      setComplaints(data);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, [statusFilter]);

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;

    setIsUpdating(true);
    try {
      const updated = await api.updateComplaintStatus(selectedComplaint.id, {
        status: transitionStatus,
        remarks: remarks.trim() || `Status moved to ${transitionStatus} by Officer.`,
      });
      showToast('success', 'Status Updated', `Complaint moved to ${transitionStatus}.`);
      setSelectedComplaint(updated);
      setRemarks('');
      fetchComplaints();
    } catch (err: any) {
      showToast('error', 'Update Failed', err.message);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchComplaints()} />
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950/30 to-slate-900 border border-blue-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-wider mb-1">
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
            Zonal Department Work Queue • {user?.department_name || 'Department not assigned'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Officer: {user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Review incoming complaints, inspect evidence authenticity, and dispatch field crews.
          </p>
        </div>

        <button
          onClick={fetchComplaints}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} /> Refresh Queue
        </button>
      </div>

      {/* Queue Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900 border border-slate-800">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-bold uppercase text-slate-300">Filter Queue:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs outline-none focus:border-blue-400"
          >
            <option value="">All Statuses ({complaints.length})</option>
            <option value="SUBMITTED">Submitted (New)</option>
            <option value="UNDER_REVIEW">Under Review</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>
        </div>
      </div>

      {/* Complaints Worklist Table */}
      <div className="rounded-3xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-4">Tracking #</th>
                <th className="p-4">Title & Details</th>
                <th className="p-4">Category</th>
                <th className="p-4">Ward</th>
                <th className="p-4">Evidence Status</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {complaints.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-500">
                    No complaints matching current filter.
                  </td>
                </tr>
              ) : (
                complaints.map((c) => {
                  const evStatus =
                    c.evidence && c.evidence.length > 0 ? c.evidence[0].verification_status : 'UNVERIFIED';

                  return (
                    <tr key={c.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="p-4 font-mono font-bold text-blue-400">
                        {c.tracking_number}
                      </td>
                      <td className="p-4 max-w-xs">
                        <div className="font-bold text-white line-clamp-1">{c.title}</div>
                        <div className="text-[11px] text-slate-400 line-clamp-1">{c.address}</div>
                      </td>
                      <td className="p-4 font-semibold text-slate-300">
                        {c.category.replace('_', ' ')}
                      </td>
                      <td className="p-4">
                        <span className="font-bold text-cyan-400">{wardShort(c.ward_number)}</span>
                      </td>
                      <td className="p-4">
                        <StatusBadge status={evStatus} type="verification" size="sm" />
                      </td>
                      <td className="p-4">
                        <StatusBadge status={c.status} type="complaint" size="sm" />
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => setSelectedComplaint(c)}
                          className="px-3 py-1.5 rounded-lg font-bold text-xs bg-blue-600/30 hover:bg-blue-600 text-blue-200 hover:text-white border border-blue-500/40 transition-all"
                        >
                          Review & Escalate
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review & Transition Drawer */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-3xl bg-slate-900 rounded-3xl border border-blue-500/40 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto relative space-y-6">
            <button
              onClick={() => setSelectedComplaint(null)}
              className="absolute top-6 right-6 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-bold text-blue-400 bg-blue-950 px-3 py-1 rounded border border-blue-800">
                {selectedComplaint.tracking_number}
              </span>
              <StatusBadge status={selectedComplaint.status} type="complaint" />
            </div>

            <div>
              <h2 className="text-xl font-bold text-white">{selectedComplaint.title}</h2>
              <p className="text-xs text-slate-300 mt-2">{selectedComplaint.description}</p>
            </div>

            {/* Evidence Verification Details */}
            {selectedComplaint.evidence && selectedComplaint.evidence.length > 0 && (
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold uppercase text-slate-400 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" /> Evidence Authenticity Analysis
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedComplaint.evidence.map((ev) => (
                    <div key={ev.id} className="rounded-xl overflow-hidden bg-slate-900 border border-slate-800">
                      <img src={ev.file_url} alt="Evidence" className="w-full h-44 object-cover" />
                      <div className="p-3 text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <StatusBadge status={ev.verification_status} type="verification" size="sm" />
                          <span className="text-[10px] text-slate-400 font-mono">
                            Heuristic score: {typeof ev.verification_score === 'number' ? `${Math.round(ev.verification_score * 100)}%` : 'n/a'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300">{ev.verification_notes}</p>
                        <div className="text-[10px] text-slate-500 font-mono truncate">
                          {ev.sha256_hash ? `SHA-256 (matched stored file): ${ev.sha256_hash}` : 'No checksum recorded'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Status Transition Form */}
            <form onSubmit={handleUpdateStatus} className="p-5 rounded-2xl bg-slate-950 border border-blue-500/30 space-y-3 text-xs">
              <h4 className="font-bold text-sm text-white">Update Lifecycle Status & Remarks</h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">New Status:</label>
                  <select
                    value={transitionStatus}
                    onChange={(e) => setTransitionStatus(e.target.value as ComplaintStatus)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white outline-none focus:border-blue-400"
                  >
                    <option value="UNDER_REVIEW">UNDER REVIEW</option>
                    <option value="ASSIGNED">ASSIGNED (Dispatch Crew)</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="RESOLVED">RESOLVED (Work Completed)</option>
                    <option value="ON_HOLD">ON HOLD</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Official Remarks / Dispatch Order:</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Dispatched Rapid Sanitation Unit Alpha for cleanup."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white outline-none focus:border-blue-400"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="px-5 py-2.5 rounded-xl font-bold bg-blue-500 text-slate-950 hover:bg-blue-400 flex items-center gap-1.5 shadow-md"
                >
                  {isUpdating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                  Execute Status Change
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
