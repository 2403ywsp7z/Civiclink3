import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { Ward, Project } from '../../types';
import { Upload, X, Video, Sparkles, RefreshCw, CheckCircle } from 'lucide-react';

interface ReelUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ReelUploadModal: React.FC<ReelUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [wards, setWards] = useState<Ward[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedWardId, setSelectedWardId] = useState<string>(user?.ward_id || '');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      api.getWards().then((w) => {
        setWards(w);
        if (!selectedWardId && w.length > 0) setSelectedWardId(w[0].id);
      });
      api.getProjects().then(setProjects);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || title.length < 3) {
      showToast('error', 'Validation Error', 'Title must be at least 3 characters.');
      return;
    }
    if (!selectedWardId) {
      showToast('error', 'Validation Error', 'Please select a ward.');
      return;
    }

    setIsUploading(true);
    try {
      // Default sample video URL if not provided
      const finalVideoUrl =
        videoUrl.trim() ||
        'https://assets.mixkit.co/videos/preview/mixkit-top-aerial-shot-of-city-traffic-at-night-41551-large.mp4';
      const finalThumbUrl =
        thumbnailUrl.trim() ||
        'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=600&q=80';

      await api.createReel({
        title: title.trim(),
        description: description.trim(),
        video_url: finalVideoUrl,
        thumbnail_url: finalThumbUrl,
        duration_seconds: 35,
        ward_id: selectedWardId,
        project_id: selectedProjectId || undefined,
      });

      showToast('success', 'Reel Published!', 'Development reel is now visible across the ward feed.');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast('error', 'Upload Failed', err.message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="w-full max-w-lg bg-slate-900 rounded-3xl border border-cyan-500/30 shadow-2xl p-6 sm:p-8 relative">
        <button
          onClick={onClose}
          className="absolute top-6 right-6 text-slate-400 hover:text-white p-1 rounded-lg"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
            <Video className="w-5 h-5" />
          </div>
          <h3 className="text-xl font-bold text-white tracking-tight">
            Publish Development Reel
          </h3>
        </div>
        <p className="text-xs text-slate-400 mb-6">
          Showcase completed milestones, road repairs, and new community amenities to citizens.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
              Reel Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. New LED Streetlight Installation — Ward 12"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              placeholder="Brief summary of what was developed or renovated..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                Ward *
              </label>
              <select
                value={selectedWardId}
                onChange={(e) => setSelectedWardId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
              >
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    Ward #{w.ward_number}: {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
                Linked Project (Optional)
              </label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
              >
                <option value="">None / General Ward Update</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
              Video File URL (MP4 / WebM)
            </label>
            <input
              type="url"
              placeholder="https://... (or leave blank to use high-res municipal sample)"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">
              Cover Thumbnail Image URL
            </label>
            <input
              type="url"
              placeholder="https://images.unsplash.com/... (optional)"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl font-bold text-slate-400 hover:text-white bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading}
              className="px-6 py-2.5 rounded-xl font-bold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 shadow-glow-cyan flex items-center gap-1.5 disabled:opacity-50"
            >
              {isUploading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              Publish Reel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
