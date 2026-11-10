import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { LoadErrorBanner } from '../../components/common/LoadErrorBanner';
import { Project } from '../../types';
import { StatusBadge } from '../../components/common/StatusBadge';
import {
  HardHat, Building2, Upload, CheckCircle, Clock,
  RefreshCw, FileText, ArrowRight, ShieldCheck
} from 'lucide-react';

export const ContractorDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [reportTitle, setReportTitle] = useState('');
  const [reportSummary, setReportSummary] = useState('');
  const [progressVal, setProgressVal] = useState<number>(70);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchContractorProjects = async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getProjects();
      setProjects(data);
    } catch (e: any) {
      setLoadError(e?.message || 'Request failed.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchContractorProjects();
  }, []);

  const handleProgressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;

    setIsSubmitting(true);
    try {
      await api.addProjectUpdate(selectedProject.id, {
        title: reportTitle.trim(),
        summary: reportSummary.trim(),
        progress_pct_reported: progressVal,
      });
      showToast('success', 'Progress Logged', 'Work progress update recorded for municipal engineers.');
      setReportTitle('');
      setReportSummary('');
      setSelectedProject(null);
      fetchContractorProjects();
    } catch (err: any) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <LoadErrorBanner message={loadError} onRetry={() => fetchContractorProjects()} />
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-slate-900 via-orange-950/30 to-slate-900 border border-orange-500/30 shadow-2xl flex flex-wrap items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-orange-400 uppercase tracking-wider mb-1">
            <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
            Contractor Work Order Hub • {user?.organization_name || 'Organisation not recorded'}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            Contractor: {user?.full_name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            Submit daily construction updates, upload milestone evidence, and report completion status.
          </p>
        </div>

        <button
          onClick={fetchContractorProjects}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} /> Refresh Contracts
        </button>
      </div>

      {/* Contracts Grid */}
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <HardHat className="w-5 h-5 text-orange-400" />
          Assigned Infrastructure Work Orders ({projects.length})
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {projects.map((p) => (
            <div key={p.id} className="p-6 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-orange-400">{p.code}</span>
                <StatusBadge status={p.status} type="project" />
              </div>

              <h4 className="text-lg font-bold text-white">{p.title}</h4>
              <p className="text-xs text-slate-400">{p.description}</p>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>Current Milestone Progress:</span>
                  <span className="font-bold text-orange-400">{p.progress_pct}%</span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-gradient-to-r from-orange-500 to-amber-400 h-full rounded-full" style={{ width: `${p.progress_pct}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs pt-3 border-t border-slate-800">
                <div className="p-2.5 rounded-xl bg-slate-950">
                  <span className="text-[10px] text-slate-500 uppercase block">Contract Value:</span>
                  <span className="font-bold text-slate-200">₹{(p.budget_inr / 100000).toFixed(1)} Lakhs</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950">
                  <span className="text-[10px] text-slate-500 uppercase block">Location:</span>
                  <span className="font-bold text-slate-200">{p.location_name}</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setSelectedProject(p);
                  setProgressVal(p.progress_pct);
                }}
                className="w-full py-2.5 rounded-xl text-xs font-bold bg-orange-600/30 hover:bg-orange-600 text-orange-200 hover:text-white border border-orange-500/40 transition-all flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4" /> Submit Daily Progress Report
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Progress Submission Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
          <div className="w-full max-w-lg bg-slate-900 rounded-3xl border border-orange-500/40 shadow-2xl p-6 sm:p-8 space-y-4">
            <h3 className="text-lg font-bold text-white">Daily Progress Report: {selectedProject.code}</h3>
            <p className="text-xs text-slate-400">{selectedProject.title}</p>

            <form onSubmit={handleProgressSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Report Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Asphalting & Curbstone Layer 2 Complete"
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-orange-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Work Summary & Materials Dispatched *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Details of manpower, concrete cubic meters poured, machinery on site..."
                  value={reportSummary}
                  onChange={(e) => setReportSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-orange-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 mb-1 font-semibold">Updated Progress % ({progressVal}%):</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={progressVal}
                  onChange={(e) => setProgressVal(Number(e.target.value))}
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
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl font-bold bg-orange-500 text-slate-950 hover:bg-orange-400"
                >
                  Submit Official Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
