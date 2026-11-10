import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { LoadErrorBanner } from '../../components/common/LoadErrorBanner';
import { Project, Complaint, ComplaintStatus } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { wardShort, orUnavailable } from '../../utils/display';
import { ComplaintTimeline } from '../../components/complaints/ComplaintTimeline';
import {
  Building2, Wrench, CheckCircle, Clock, FileText,
  AlertTriangle, RefreshCw, Layers, PlusCircle, ArrowRight,
  ShieldCheck, MapPin, Camera, X
} from 'lucide-react';

export const EngineerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [activeTab, setActiveTab] = useState<'COMPLAINTS' | 'PROJECTS'>('COMPLAINTS');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  
  // Complaint modal state
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [complaintStatus, setComplaintStatus] = useState<ComplaintStatus>('IN_PROGRESS');
  const [resolutionNotes, setResolutionNotes] = useState<string>('');
  const [resolutionEvidenceUrl, setResolutionEvidenceUrl] = useState<string>('');
  const [isUpdatingComplaint, setIsUpdatingComplaint] = useState<boolean>(false);

  // Project inspection modal state
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [inspectionTitle, setInspectionTitle] = useState('');
  const [inspectionNotes, setInspectionNotes] = useState('');
  // Starts from the project's recorded progress when the inspection modal opens.
  const [progressReported, setProgressReported] = useState<number>(0);
  const [isSubmittingInspection, setIsSubmittingInspection] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchEngineerData = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [cList, pList] = await Promise.all([
        api.getComplaints({ department_id: user?.department_id || undefined }),
        api.getProjects(),
      ]);
      setComplaints(cList);
      setProjects(pList);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEngineerData();
  }, []);

  const handleUpdateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;

    setIsUpdatingComplaint(true);
    try {
      const updated = await api.updateComplaintStatus(selectedComplaint.id, {
        status: complaintStatus,
        resolution_notes: resolutionNotes.trim() || undefined,
        resolution_evidence_url: resolutionEvidenceUrl.trim() || undefined,
        remarks: resolutionNotes.trim() || `Technical progress updated by Engineer ${user?.full_name}.`,
      });
      showToast('success', 'Complaint Updated', `Status updated to ${complaintStatus}.`);
      setSelectedComplaint(updated);
      setResolutionNotes('');
      setResolutionEvidenceUrl('');
      fetchEngineerData();
    } catch (err: any) {
      showToast('error', 'Update Failed', err.message);
    } finally {
      setIsUpdatingComplaint(false);
    }
  };

  const handlePostInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;

    setIsSubmittingInspection(true);
    try {
      await api.addProjectUpdate(selectedProject.id, {
        title: inspectionTitle.trim(),
        summary: inspectionNotes.trim(),
        progress_pct_reported: progressReported,
      });
      showToast('success', 'Site Inspection Logged', 'Technical audit report submitted.');
      setInspectionTitle('');
      setInspectionNotes('');
      setSelectedProject(null);
      fetchEngineerData();
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsSubmittingInspection(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchEngineerData()} />
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900 border border-indigo-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">
            <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
            Executive Technical Engineer Portal • Infrastructure & Quality Assurance
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Engineer: {user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Site inspection audits, milestone progress validation, and on-site technical resolution.
          </p>
        </div>

        <button
          onClick={fetchEngineerData}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2 border border-slate-700"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} /> Refresh Data
        </button>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('COMPLAINTS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'COMPLAINTS'
              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-sm'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          Assigned Technical Grievances ({complaints.length})
        </button>

        <button
          onClick={() => setActiveTab('PROJECTS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'PROJECTS'
              ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shadow-sm'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Capital Works Projects ({projects.length})
        </button>
      </div>

      {/* Tab: Assigned Technical Complaints */}
      {activeTab === 'COMPLAINTS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Wrench className="w-5 h-5 text-indigo-400" />
              Technical Complaint Resolution Queue
            </h3>
            <span className="text-xs text-slate-400">
              Department: {user?.department_name || 'Department not assigned'}
            </span>
          </div>

          <div className="rounded-3xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="p-4">Tracking #</th>
                    <th className="p-4">Title & Details</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Ward</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {complaints.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-12 text-center text-slate-500">
                        No technical complaints in queue.
                      </td>
                    </tr>
                  ) : (
                    complaints.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="p-4 font-mono font-bold text-indigo-400">
                          {c.tracking_number}
                        </td>
                        <td className="p-4 max-w-xs">
                          <div className="font-bold text-white line-clamp-1">{c.title}</div>
                          <div className="text-[11px] text-slate-400 line-clamp-1">{c.address}</div>
                        </td>
                        <td className="p-4 font-semibold text-slate-300">
                          {c.category.replace('_', ' ')}
                        </td>
                        <td className="p-4 font-bold text-cyan-400">
                          {wardShort(c.ward_number)}
                        </td>
                        <td className="p-4">
                          <StatusBadge status={c.status} type="complaint" size="sm" />
                        </td>
                        <td className="p-4 text-right">
                          <button
                            onClick={() => {
                              setSelectedComplaint(c);
                              setComplaintStatus(c.status === 'SUBMITTED' || c.status === 'ASSIGNED' ? 'IN_PROGRESS' : 'RESOLVED');
                            }}
                            className="px-3 py-1.5 rounded-lg font-bold text-xs bg-indigo-600/30 hover:bg-indigo-600 text-indigo-200 hover:text-white border border-indigo-500/40 transition-all"
                          >
                            Inspect & Resolve
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Capital Works Projects */}
      {activeTab === 'PROJECTS' && (
        <div className="space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-400" />
            Assigned Engineering Capital Works ({projects.length})
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {projects.map((p) => (
              <div key={p.id} className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-cyan-400">{p.code}</span>
                  <StatusBadge status={p.status} type="project" />
                </div>

                <h4 className="text-lg font-bold text-white">{p.title}</h4>
                <p className="text-xs text-slate-400">{p.description}</p>

                <div className="space-y-1 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Physical Progress:</span>
                    <span className="font-bold text-indigo-400">{p.progress_pct}%</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-gradient-to-r from-indigo-500 to-cyan-400 h-full rounded-full" style={{ width: `${p.progress_pct}%` }} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-800">
                  <div className="p-2.5 rounded-xl bg-slate-950">
                    <span className="text-[10px] text-slate-500 uppercase block">Contractor:</span>
                    <span className="font-bold text-slate-200">{orUnavailable(p.contractor_name)}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950">
                    <span className="text-[10px] text-slate-500 uppercase block">Ward:</span>
                    <span className="font-bold text-slate-200">{wardShort(p.ward_number)}</span>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSelectedProject(p);
                    setProgressReported(p.progress_pct ?? 0);
                  }}
                  className="w-full py-2.5 rounded-xl text-xs font-bold bg-indigo-600/30 hover:bg-indigo-600 text-indigo-200 hover:text-white border border-indigo-500/40 transition-all flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-4 h-4" /> Log Site Inspection Audit
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Technical Complaint Resolution Modal */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-3xl bg-slate-900 rounded-3xl border border-indigo-500/40 shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto relative space-y-6">
            <button
              onClick={() => setSelectedComplaint(null)}
              className="absolute top-6 right-6 text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs font-bold text-indigo-400 bg-indigo-950 px-3 py-1 rounded border border-indigo-800">
                {selectedComplaint.tracking_number}
              </span>
              <StatusBadge status={selectedComplaint.status} type="complaint" />
            </div>

            <div>
              <h2 className="text-xl font-bold text-white">{selectedComplaint.title}</h2>
              <p className="text-xs text-slate-300 mt-2">{selectedComplaint.description}</p>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-2">
                <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                <span>{selectedComplaint.address || 'Address not provided'} ({wardShort(selectedComplaint.ward_number)})</span>
              </div>
            </div>

            {/* Evidence items */}
            {selectedComplaint.evidence && selectedComplaint.evidence.length > 0 && (
              <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                <h4 className="text-xs font-bold uppercase text-slate-400">Citizen Site Evidence:</h4>
                <div className="grid grid-cols-2 gap-3">
                  {selectedComplaint.evidence.map((ev) => (
                    <div key={ev.id} className="rounded-xl overflow-hidden bg-slate-900 border border-slate-800">
                      <img src={ev.file_url} alt="Evidence" className="w-full h-36 object-cover" />
                      <div className="p-2 text-[10px] text-slate-400 flex items-center justify-between">
                        <StatusBadge status={ev.verification_status} type="verification" size="sm" />
                        <span>{ev.source}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Engineer Resolution Form */}
            <form onSubmit={handleUpdateComplaint} className="p-5 rounded-2xl bg-slate-950 border border-indigo-500/30 space-y-3 text-xs">
              <h4 className="font-bold text-sm text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-indigo-400" />
                Technical Assessment & Field Action
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Workflow Status:</label>
                  <select
                    value={complaintStatus}
                    onChange={(e) => setComplaintStatus(e.target.value as ComplaintStatus)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white outline-none focus:border-indigo-400"
                  >
                    <option value="IN_PROGRESS">IN PROGRESS (Work Underway)</option>
                    <option value="RESOLVED">RESOLVED (Technical Work Complete)</option>
                    <option value="ON_HOLD">ON HOLD (Requires Heavy Machinery)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 mb-1 font-semibold">Completion Evidence URL (Optional):</label>
                  <input
                    type="url"
                    placeholder="https://... (photo of completed work)"
                    value={resolutionEvidenceUrl}
                    onChange={(e) => setResolutionEvidenceUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Technical Notes & Remediation Summary *</label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Asphalting completed with 80mm bituminous layer. Cured and road open for traffic."
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white outline-none focus:border-indigo-400"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedComplaint(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingComplaint}
                  className="px-5 py-2.5 rounded-xl font-bold bg-indigo-500 text-white hover:bg-indigo-400 flex items-center gap-1.5 shadow-md disabled:opacity-50"
                >
                  {isUpdatingComplaint ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                  Submit Technical Update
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

      {/* Project Inspection Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-lg bg-slate-900 rounded-3xl border border-indigo-500/40 shadow-2xl p-6 sm:p-8 space-y-4">
            <h3 className="text-lg font-bold text-white">Log Site Inspection: {selectedProject.code}</h3>
            <p className="text-xs text-slate-400">{selectedProject.title}</p>

            <form onSubmit={handlePostInspection} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Inspection Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Foundation Structural Load & Core Test Pass"
                  value={inspectionTitle}
                  onChange={(e) => setInspectionTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-indigo-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Technical Summary & Findings *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Notes on contractor adherence, material grade, and testing..."
                  value={inspectionNotes}
                  onChange={(e) => setInspectionNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-indigo-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Verified Progress % ({progressReported}%):</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={progressReported}
                  onChange={(e) => setProgressReported(Number(e.target.value))}
                  className="w-full"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingInspection}
                  className="px-5 py-2 rounded-xl font-bold bg-indigo-500 text-white hover:bg-indigo-400"
                >
                  Submit Inspection Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
