import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useCamera } from '../../hooks/useCamera';
import { useGeolocation } from '../../hooks/useGeolocation';
import { api } from '../../services/api';
import { Ward, ComplaintCategory, ComplaintPriority } from '../../types';
import { wardLabel } from '../../utils/display';
import confetti from 'canvas-confetti';
import {
  Camera, Video, Upload, MapPin, Sparkles,
  AlertCircle, RefreshCw, ShieldCheck, StopCircle, ArrowRight
} from 'lucide-react';

interface ComplaintFormProps {
  onSuccess?: (complaintId: string) => void;
  onCancel?: () => void;
}

const CATEGORIES: { value: ComplaintCategory; label: string; icon: string }[] = [
  { value: 'ROADS_POTHOLES', label: 'Roads & Potholes', icon: '🛣️' },
  { value: 'GARBAGE_WASTE', label: 'Garbage & Solid Waste', icon: '🗑️' },
  { value: 'STREETLIGHTS', label: 'Streetlights & Electrical', icon: '💡' },
  { value: 'WATER_LEAKAGE', label: 'Water Supply Leakage', icon: '🚰' },
  { value: 'DRAINAGE', label: 'Drainage & Desilting', icon: '🌊' },
  { value: 'SANITATION', label: 'Public Hygiene & Sanitation', icon: '🧹' },
  { value: 'PUBLIC_PROPERTY', label: 'Public Parks & Property', icon: '🌳' },
  { value: 'HEALTH', label: 'Vector & Health Alert', icon: '🏥' },
  { value: 'ELECTRICITY', label: 'Electricity & Power Supply', icon: '⚡' },
  { value: 'OTHER', label: 'Other Civic Grievance', icon: '📋' },
];

export const ComplaintForm: React.FC<ComplaintFormProps> = ({ onSuccess, onCancel }) => {
  const { user } = useAuth();
  const { showToast } = useNotifications();

  // Hardware Hooks
  const camera = useCamera();
  const geo = useGeolocation();

  // Form State
  const [wards, setWards] = useState<Ward[]>([]);
  const [wardsError, setWardsError] = useState<string | null>(null);
  // Pre-select only the citizen's own registered ward; never guess one.
  const [selectedWardId, setSelectedWardId] = useState<string>(user?.ward_id || '');
  const [category, setCategory] = useState<ComplaintCategory>('ROADS_POTHOLES');
  const [priority, setPriority] = useState<ComplaintPriority>('MEDIUM');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(null);
  const [activeMediaSource, setActiveMediaSource] = useState<'NONE' | 'CAMERA_PHOTO' | 'CAMERA_VIDEO' | 'UPLOAD'>('NONE');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState<{
    is_duplicate: boolean;
    nearby_count: number;
    nearest_complaint: { tracking_number: string; status: string; title: string } | null;
    message: string;
  } | null>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);

  // Derived: is current category a pothole report?
  const isPothole = category === 'ROADS_POTHOLES';

  useEffect(() => {
    api.getWards()
      .then(setWards)
      .catch((e) => setWardsError(e?.message || 'Wards could not be loaded.'));
  }, []);

  const hasGps = geo.latitude !== null && geo.longitude !== null;

  // Update address when GPS finishes
  useEffect(() => {
    if (geo.address) {
      setAddress(geo.address);
    }
  }, [geo.address]);

  // GAP 12: Auto-check for duplicate complaints when category=ROADS_POTHOLES and GPS is acquired
  useEffect(() => {
    if (isPothole && geo.latitude && geo.longitude) {
      const checkDuplicate = async () => {
        setIsCheckingDuplicate(true);
        try {
          const result = await api.checkDuplicateComplaint(
            geo.latitude!,
            geo.longitude!,
            'ROADS_POTHOLES',
            0.15, // 150 meter radius
          );
          if (result.is_duplicate) {
            setDuplicateWarning(result);
          } else {
            setDuplicateWarning(null);
          }
        } catch {
          // ignore — duplicate check is a UX hint, not blocking
        } finally {
          setIsCheckingDuplicate(false);
        }
      };
      checkDuplicate();
    } else {
      setDuplicateWarning(null);
    }
  }, [isPothole, geo.latitude, geo.longitude]);

  // Handle uploaded file fallback
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setUploadedFile(file);
      setUploadedPreview(URL.createObjectURL(file));
      setActiveMediaSource('UPLOAD');
      camera.resetCaptures();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || title.length < 5) {
      showToast('error', 'Validation Error', 'Title must be at least 5 characters.');
      return;
    }
    if (!description.trim() || description.length < 10) {
      showToast('error', 'Validation Error', 'Description must be at least 10 characters.');
      return;
    }
    if (!selectedWardId) {
      showToast('error', 'Validation Error', 'Please select the ward where the issue is located.');
      return;
    }
    if (!hasGps && !address.trim()) {
      showToast(
        'error',
        'Location Required',
        'Capture your device GPS location, or type the street / area address of the issue.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Upload evidence if captured or selected
      const evidenceItems = [];

      let fileToUpload: File | null = null;
      let sourceTag: 'CAMERA_CAPTURE' | 'UPLOADED_FILE' = 'UPLOADED_FILE';

      if (camera.capturedPhoto) {
        fileToUpload = camera.capturedPhoto;
        sourceTag = 'CAMERA_CAPTURE';
      } else if (camera.recordedVideo) {
        fileToUpload = camera.recordedVideo;
        sourceTag = 'CAMERA_CAPTURE';
      } else if (uploadedFile) {
        fileToUpload = uploadedFile;
        sourceTag = 'UPLOADED_FILE';
      }

      if (fileToUpload) {
        const uploadedEvidence = await api.uploadEvidence(
          fileToUpload,
          sourceTag,
          geo.latitude ?? undefined,
          geo.longitude ?? undefined
        );

        evidenceItems.push({
          file_url: uploadedEvidence.file_url,
          thumbnail_url: uploadedEvidence.thumbnail_url,
          file_type: uploadedEvidence.file_type,
          file_size_bytes: uploadedEvidence.file_size_bytes,
          source: uploadedEvidence.source,
          sha256_hash: uploadedEvidence.sha256_hash,
          latitude: geo.latitude ?? undefined,
          longitude: geo.longitude ?? undefined,
        });
      }

      // 2. Submit Complaint
      const complaint = await api.createComplaint({
        title: title.trim(),
        description: description.trim(),
        category,
        ward_id: selectedWardId,
        ...(hasGps
          ? { latitude: geo.latitude!, longitude: geo.longitude!, location_source: 'GPS' as const }
          : { location_source: 'MANUAL' as const }),
        address: address.trim() || undefined,
        landmark: landmark.trim() || undefined,
        priority,
        evidence_items: evidenceItems,
      });

      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#06b6d4', '#10b981', '#0284c7'],
      });

      showToast(
        'success',
        'Complaint Submitted!',
        `Your grievance has been assigned tracking #${complaint.tracking_number}`
      );

      if (onSuccess) {
        onSuccess(complaint.id);
      }
    } catch (err: any) {
      showToast('error', 'Submission Failed', err.message || 'Could not register complaint.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 sm:p-8 rounded-3xl bg-slate-900/90 border border-cyan-500/30 shadow-2xl backdrop-blur-2xl">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              <Camera className="w-5 h-5" />
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Report Civic Issue
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Attach photo/video evidence and the issue location (device GPS or a typed address).
          </p>
        </div>
        {onCancel && (
          <button
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700"
          >
            Cancel
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        
        {/* Category Picker Grid */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
            1. Select Category *
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {CATEGORIES.map((cat) => {
              const isSelected = category === cat.value;
              return (
                <button
                  type="button"
                  key={cat.value}
                  onClick={() => setCategory(cat.value)}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all ${
                    isSelected
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold shadow-glow-cyan'
                      : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700/80 text-slate-300'
                  }`}
                >
                  <span className="text-lg">{cat.icon}</span>
                  <span className="text-xs leading-tight">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* GAP 12: Duplicate Pothole Warning Banner */}
        {isPothole && (
          <div>
            {isCheckingDuplicate && (
              <div className="flex items-center gap-2 text-xs text-slate-400 px-1">
                <span className="w-3 h-3 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
                Checking for nearby pothole reports...
              </div>
            )}
            {duplicateWarning && duplicateWarning.is_duplicate && (
              <div className="p-4 rounded-2xl bg-amber-950/50 border border-amber-500/50 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                    <AlertCircle className="w-4 h-4" />
                    Nearby Pothole Already Reported
                  </div>
                  <button
                    type="button"
                    onClick={() => setDuplicateWarning(null)}
                    className="text-slate-400 hover:text-white text-xs"
                  >
                    Dismiss
                  </button>
                </div>
                <p className="text-xs text-amber-200/80">
                  {duplicateWarning.message}
                </p>
                {duplicateWarning.nearest_complaint && (
                  <div className="text-xs text-slate-300 bg-slate-900/60 p-2 rounded-xl border border-slate-800">
                    <span className="font-mono text-cyan-400 font-bold">{duplicateWarning.nearest_complaint.tracking_number}</span>
                    {' '}— {duplicateWarning.nearest_complaint.title}
                    <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300">
                      {duplicateWarning.nearest_complaint.status}
                    </span>
                  </div>
                )}
                <p className="text-[11px] text-amber-300/60">
                  You may still submit if this is a different or more severe pothole.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Title & Description */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              2. Complaint Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Hazardous deep pothole on MG Road near Bus Stop #4"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              3. Issue Description & Details *
            </label>
            <textarea
              required
              rows={3}
              placeholder="Provide exact details (e.g. causing severe traffic bottlenecks, overflowing since 2 days, water gushing out)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-500 text-sm focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              Municipal Ward *
            </label>
            <select
              required
              value={selectedWardId}
              onChange={(e) => setSelectedWardId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:border-cyan-400 outline-none"
            >
              <option value="">Select the ward where the issue is…</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {wardLabel(w.ward_number, w.name)}
                  {w.verification_status === 'NEEDS_OFFICIAL_VERIFICATION' ? ' (pending official verification)' : ''}
                </option>
              ))}
            </select>
            {wardsError && <p className="mt-1 text-[11px] text-rose-400">Wards unavailable: {wardsError}</p>}
            {!wardsError && wards.length === 0 && (
              <p className="mt-1 text-[11px] text-amber-400">No wards have been imported yet.</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-1.5">
              {/* GAP 11: Adapt label for pothole severity */}
              {isPothole ? 'Pothole Severity *' : 'Urgency / Priority'}
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:border-cyan-400 outline-none"
            >
              {isPothole ? (
                <>
                  <option value="LOW">Low — Small pothole, minor inconvenience</option>
                  <option value="MEDIUM">Medium — Noticeable pothole, causes discomfort</option>
                  <option value="HIGH">High — Large pothole, vehicle damage risk</option>
                  <option value="CRITICAL">Critical — Major hazard, accident risk (immediate)</option>
                </>
              ) : (
                <>
                  <option value="LOW">Low — Routine</option>
                  <option value="MEDIUM">Medium — Normal</option>
                  <option value="HIGH">High — Needs prompt action</option>
                  <option value="CRITICAL">Critical — Hazard to safety</option>
                </>
              )}
            </select>
          </div>
        </div>

        {/* Real Camera & Photo/Video Evidence Capture */}
        <div className="p-5 rounded-2xl bg-slate-950/80 border border-cyan-500/20">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-cyan-400" />
                4. Visual Evidence (optional)
              </h3>
              <p className="text-xs text-slate-400">
                Use your camera or attach a file. All evidence is reviewed by municipal staff.
              </p>
            </div>
            {camera.capturedPhoto || camera.recordedVideo || uploadedFile ? (
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Evidence Attached
              </span>
            ) : null}
          </div>

          {/* Camera Viewfinder Stream */}
          {camera.isStreaming && (
            <div className="relative rounded-2xl overflow-hidden bg-black border-2 border-cyan-500/60 mb-4 max-w-md mx-auto aspect-video">
              <video
                ref={camera.videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />

              {/* Viewfinder crosshairs */}
              <div className="absolute inset-0 pointer-events-none border border-cyan-400/20 m-4 rounded-xl flex items-center justify-center">
                <div className="w-8 h-8 border-t-2 border-b-2 border-cyan-400/60" />
                <div className="w-8 h-8 border-l-2 border-r-2 border-cyan-400/60 absolute" />
              </div>

              {camera.isRecording && (
                <div className="absolute top-3 left-3 bg-rose-600/90 text-white px-3 py-1 rounded-full text-xs font-bold flex items-center gap-2 animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-white" />
                  Recording: {camera.recordingDuration}s
                </div>
              )}

              {/* Controls bar inside video */}
              <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-3 z-10">
                {!camera.isRecording ? (
                  <>
                    <button
                      type="button"
                      onClick={camera.takePhoto}
                      className="px-4 py-2 rounded-full bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg hover:bg-cyan-400"
                    >
                      <Camera className="w-4 h-4" /> Snap Photo
                    </button>
                    <button
                      type="button"
                      onClick={camera.startVideoRecording}
                      className="px-4 py-2 rounded-full bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-lg hover:bg-rose-400"
                    >
                      <Video className="w-4 h-4" /> Record Video
                    </button>
                    <button
                      type="button"
                      onClick={camera.stopCamera}
                      className="px-3 py-2 rounded-full bg-slate-800/90 text-slate-300 font-bold text-xs hover:bg-slate-700"
                    >
                      Close
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={camera.stopVideoRecording}
                    className="px-5 py-2.5 rounded-full bg-rose-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-xl animate-pulse"
                  >
                    <StopCircle className="w-4 h-4" /> Stop & Save Recording
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Action Buttons if not streaming */}
          {!camera.isStreaming && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => camera.startCamera('environment')}
                className="px-4 py-2 rounded-xl bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-300 border border-cyan-500/40 text-xs font-bold flex items-center gap-2 transition-all"
              >
                <Camera className="w-4 h-4 text-cyan-400" />
                Capture Photo with Camera
              </button>

              <button
                type="button"
                onClick={() => camera.startCamera('environment')}
                className="px-4 py-2 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 text-xs font-bold flex items-center gap-2 transition-all"
              >
                <Video className="w-4 h-4 text-blue-400" />
                Record Video Evidence
              </button>

              <label className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all">
                <Upload className="w-4 h-4 text-slate-400" />
                Upload Existing File
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {camera.error && (
            <div className="mt-3 text-xs text-amber-400 bg-amber-950/40 border border-amber-800/60 p-2.5 rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {camera.error}
            </div>
          )}

          {/* Evidence Preview Box */}
          {(camera.photoPreviewUrl || camera.videoPreviewUrl || uploadedPreview) && (
            <div className="mt-4 p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {camera.photoPreviewUrl && (
                  <img
                    src={camera.photoPreviewUrl}
                    alt="Evidence Preview"
                    className="w-16 h-16 rounded-lg object-cover border border-cyan-500/40"
                  />
                )}
                {camera.videoPreviewUrl && (
                  <video
                    src={camera.videoPreviewUrl}
                    controls
                    className="w-20 h-16 rounded-lg object-cover border border-cyan-500/40"
                  />
                )}
                {uploadedPreview && !camera.photoPreviewUrl && !camera.videoPreviewUrl && (
                  <img
                    src={uploadedPreview}
                    alt="Upload Preview"
                    className="w-16 h-16 rounded-lg object-cover border border-slate-700"
                  />
                )}

                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    {camera.capturedPhoto || camera.recordedVideo ? (
                      <span className="text-cyan-400 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Camera Capture
                      </span>
                    ) : (
                      <span className="text-slate-300">Uploaded File</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Source: {camera.capturedPhoto || camera.recordedVideo ? 'CAMERA_CAPTURE' : 'UPLOADED_FILE'}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    SHA-256 checksum is computed by the server on upload
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  camera.resetCaptures();
                  setUploadedFile(null);
                  setUploadedPreview(null);
                }}
                className="text-xs text-rose-400 hover:underline px-2"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        {/* Real Geolocation & Location Acquisition */}
        <div className="p-5 rounded-2xl bg-slate-950/80 border border-cyan-500/20">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-cyan-400" />
                5. Issue Location *
              </h3>
              <p className="text-xs text-slate-400">
                Capture device GPS (browser permission required), or type the address below.
              </p>
            </div>
            <button
              type="button"
              onClick={geo.requestLocation}
              disabled={geo.isLoading}
              className="px-3.5 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              {geo.isLoading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MapPin className="w-3.5 h-3.5" />
              )}
              {hasGps ? 'Re-capture GPS' : 'Capture Device GPS'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Latitude & Longitude:</span>
              {hasGps ? (
                <span className="font-mono text-cyan-300 font-bold">
                  {geo.latitude!.toFixed(6)}, {geo.longitude!.toFixed(6)}
                </span>
              ) : (
                <span className="text-slate-500 font-semibold">Not captured</span>
              )}
              {geo.accuracy && (
                <span className="text-slate-500 block text-[10px] mt-0.5">
                  Accuracy: ±{geo.accuracy} meters
                </span>
              )}
            </div>

            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
              <span className="text-slate-400 block text-[10px] uppercase font-bold">Location Source:</span>
              {hasGps ? (
                <span className="text-emerald-400 font-bold flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5" /> Device GPS
                </span>
              ) : (
                <span className="text-amber-400 font-bold mt-0.5 block">
                  No GPS: the typed address will be used
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Street / Area Address{hasGps ? '' : ' *'}:
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, area and locality of the issue"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Nearest Landmark:
              </label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="A nearby landmark (optional)"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          {geo.error && (
            <div className="mt-3 text-xs text-amber-400 bg-amber-950/30 border border-amber-800/50 p-2.5 rounded-xl">
              {geo.error}
            </div>
          )}
        </div>

        {/* Submit CTA */}
        <div className="pt-4 flex items-center justify-end gap-3">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:text-white bg-slate-800"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-3 rounded-xl font-extrabold text-sm text-slate-950 bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 shadow-glow-cyan flex items-center gap-2 transition-all disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Validating & Dispatching...
              </>
            ) : (
              <>
                Submit Official Complaint
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
