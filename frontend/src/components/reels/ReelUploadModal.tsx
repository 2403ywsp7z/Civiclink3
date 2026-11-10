import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { api } from '../../services/api';
import { Ward, Project } from '../../types';
import { wardLabel } from '../../utils/display';
import { Upload, X, Video, RefreshCw } from 'lucide-react';

interface ReelUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

// Must match backend ReelCategoryEnum values.
const REEL_CATEGORIES = [
  'Road Development',
  'Pothole Repairs',
  'Water Supply',
  'Sanitation',
  'Waste Management',
  'Electricity and Streetlights',
  'Infrastructure',
  'Government Projects',
  'Community Activities',
  'Completed and Ongoing Projects',
  'Uncategorized',
];

const VIDEO_TYPES = ['video/mp4', 'video/webm'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Duration read from the actual file's metadata; null if the browser cannot determine it. */
const readVideoDuration = (file: File): Promise<number | null> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.onloadedmetadata = () =>
      done(Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration) : null);
    video.onerror = () => done(null);
    video.src = url;
  });

export const ReelUploadModal: React.FC<ReelUploadModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  const [wards, setWards] = useState<Ward[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedWardId, setSelectedWardId] = useState<string>(user?.ward_id || '');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [category, setCategory] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);

  const wardLocked = user?.role === 'NAGAR_SEVAK' && !!user?.ward_id;

  useEffect(() => {
    if (!isOpen) return;
    setLoadError(null);
    Promise.all([api.getWards(), api.getProjects()])
      .then(([w, p]) => {
        setWards(w);
        setProjects(p);
      })
      .catch((e) => setLoadError(e?.message || 'Wards/projects could not be loaded.'));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleVideoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setVideoDuration(null);
    if (file && !VIDEO_TYPES.includes(file.type)) {
      showToast('error', 'Unsupported Video', 'Upload an MP4 or WebM video file.');
      setVideoFile(null);
      return;
    }
    setVideoFile(file);
    if (file) setVideoDuration(await readVideoDuration(file));
  };

  const handleThumbChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (file && !IMAGE_TYPES.includes(file.type)) {
      showToast('error', 'Unsupported Image', 'Upload a JPEG, PNG or WebP thumbnail.');
      setThumbnailFile(null);
      return;
    }
    setThumbnailFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) {
      showToast('error', 'Validation Error', 'Title must be at least 3 characters.');
      return;
    }
    if (!selectedWardId) {
      showToast('error', 'Validation Error', 'Please select a ward.');
      return;
    }
    if (!category) {
      showToast('error', 'Validation Error', 'Please select a category.');
      return;
    }
    if (!videoFile) {
      showToast('error', 'Video Required', 'Upload the reel video file. External or sample videos are not accepted.');
      return;
    }

    setIsUploading(true);
    try {
      const video = await api.uploadEvidence(videoFile, 'UPLOADED_FILE', undefined, undefined, undefined, 'reels');
      const thumb = thumbnailFile
        ? await api.uploadEvidence(thumbnailFile, 'UPLOADED_FILE', undefined, undefined, undefined, 'thumbnails')
        : null;

      await api.createReel({
        title: title.trim(),
        description: description.trim() || undefined,
        video_url: video.file_url,
        thumbnail_url: thumb?.file_url,
        duration_seconds: videoDuration,
        ward_id: selectedWardId,
        project_id: selectedProjectId || undefined,
        category,
      });

      showToast('success', 'Reel Submitted', 'The reel is pending moderation before it appears in the public feed.');
      onSuccess();
      onClose();
    } catch (err: any) {
      showToast('error', 'Upload Failed', err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white outline-none focus:border-cyan-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-slate-900 rounded-3xl border border-cyan-500/30 shadow-2xl p-6 sm:p-8 relative">
        <button onClick={onClose} className="absolute top-6 right-6 text-slate-400 hover:text-white p-1 rounded-lg">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
            <Video className="w-5 h-5" />
          </div>
          <h3 className="text-xl font-bold text-white tracking-tight">Submit Development Reel</h3>
        </div>
        <p className="text-xs text-slate-400 mb-6">
          Upload real footage of completed or ongoing work. Reels are reviewed before publication.
        </p>

        {loadError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-300">{loadError}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">Reel Title *</label>
            <input
              type="text"
              required
              placeholder="What does this reel show?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">Ward *</label>
              <select
                required
                disabled={wardLocked}
                value={selectedWardId}
                onChange={(e) => setSelectedWardId(e.target.value)}
                className={inputCls}
              >
                <option value="">Select ward…</option>
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {wardLabel(w.ward_number, w.name)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">Category *</label>
              <select required value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
                <option value="">Select category…</option>
                {REEL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">Linked Project</label>
            <select value={selectedProjectId} onChange={(e) => setSelectedProjectId(e.target.value)} className={inputCls}>
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">Video File (MP4 / WebM) *</label>
            <input type="file" accept="video/mp4,video/webm" onChange={handleVideoChange} className={inputCls} />
            {videoFile && (
              <p className="mt-1 text-[11px] text-slate-400">
                {videoFile.name} • {(videoFile.size / (1024 * 1024)).toFixed(1)} MB • duration:{' '}
                {videoDuration !== null ? `${videoDuration}s` : 'could not be read'}
              </p>
            )}
          </div>

          <div>
            <label className="block font-bold uppercase tracking-wider text-slate-300 mb-1">Thumbnail Image (optional)</label>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleThumbChange} className={inputCls} />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl font-bold text-slate-400 bg-slate-800 hover:text-white">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading}
              className="px-5 py-2.5 rounded-xl font-extrabold text-slate-950 bg-gradient-to-r from-cyan-400 to-emerald-400 flex items-center gap-2 disabled:opacity-50"
            >
              {isUploading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {isUploading ? 'Uploading…' : 'Upload & Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
