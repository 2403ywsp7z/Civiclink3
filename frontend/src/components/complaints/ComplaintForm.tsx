import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import { useCamera } from '../../hooks/useCamera';
import { useGeolocation } from '../../hooks/useGeolocation';
import { api } from '../../services/api';
import { ComplaintLocationPicker } from '../maps/ComplaintLocationPicker';
import { Ward, ComplaintCategory, ComplaintPriority } from '../../types';
import { wardLabel } from '../../utils/display';
import confetti from 'canvas-confetti';
import { prefersReducedMotion, tokenColor } from '../../utils/theme';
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
  const [searchParams] = useSearchParams();

  // Hardware Hooks
  const camera = useCamera();
  const geo = useGeolocation();

  // Form State
  const [wards, setWards] = useState<Ward[]>([]);
  const [wardsError, setWardsError] = useState<string | null>(null);
  // Pre-select only the citizen's own registered ward; never guess one.
  const [selectedWardId, setSelectedWardId] = useState<string>(user?.ward_id || '');
  const requestedCategory = searchParams.get('category');
  const validRequestedCategory = CATEGORIES.find((item) => item.value === requestedCategory)?.value;
  const [category, setCategory] = useState<ComplaintCategory>(validRequestedCategory || 'ROADS_POTHOLES');
  const [mapCoordinate, setMapCoordinate] = useState<{ latitude: number; longitude: number } | null>(null);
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
  const selectedLatitude = mapCoordinate?.latitude ?? geo.latitude;
  const selectedLongitude = mapCoordinate?.longitude ?? geo.longitude;
  const hasLocation = selectedLatitude !== null && selectedLongitude !== null;
  const selectedWard = wards.find((ward) => ward.id === selectedWardId);
  const mapCenter = selectedWard?.center_latitude != null && selectedWard.center_longitude != null
    ? { latitude: selectedWard.center_latitude, longitude: selectedWard.center_longitude }
    : hasGps ? { latitude: geo.latitude!, longitude: geo.longitude! } : null;

  // Update address when GPS finishes
  useEffect(() => {
    if (geo.address) {
      setAddress(geo.address);
    }
  }, [geo.address]);

  // GAP 12: Auto-check for duplicate complaints when category=ROADS_POTHOLES and GPS is acquired
  useEffect(() => {
    if (isPothole && selectedLatitude !== null && selectedLongitude !== null) {
      const checkDuplicate = async () => {
        setIsCheckingDuplicate(true);
        try {
          const result = await api.checkDuplicateComplaint(
            selectedLatitude,
            selectedLongitude,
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
  }, [isPothole, selectedLatitude, selectedLongitude]);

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
    if (!hasLocation && !address.trim()) {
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
          selectedLatitude ?? undefined,
          selectedLongitude ?? undefined
        );

        evidenceItems.push({
          file_url: uploadedEvidence.file_url,
          thumbnail_url: uploadedEvidence.thumbnail_url,
          file_type: uploadedEvidence.file_type,
          file_size_bytes: uploadedEvidence.file_size_bytes,
          source: uploadedEvidence.source,
          sha256_hash: uploadedEvidence.sha256_hash,
          latitude: selectedLatitude ?? undefined,
          longitude: selectedLongitude ?? undefined,
        });
      }

      // 2. Submit Complaint
      const complaint = await api.createComplaint({
        title: title.trim(),
        description: description.trim(),
        category,
        ward_id: selectedWardId,
        ...(hasLocation ? {
          latitude: selectedLatitude!,
          longitude: selectedLongitude!,
          location_source: mapCoordinate ? 'MANUAL' as const : 'GPS' as const,
        } : { location_source: 'MANUAL' as const }),
        address: address.trim() || undefined,
        landmark: landmark.trim() || undefined,
        priority,
        evidence_items: evidenceItems,
      });

      if (!prefersReducedMotion()) {
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 },
          colors: [tokenColor('primary'), tokenColor('success'), tokenColor('info')],
          disableForReducedMotion: true,
        });
      }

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
    <div className="max-w-4xl mx-auto p-6 sm:p-8 rounded-3xl bg-card/90 border border-primary/30 shadow-2xl backdrop-blur-2xl">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 border-b border-line">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-primary/15 text-primary border border-primary/30">
              <Camera className="w-5 h-5" />
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-fg tracking-tight">
              Report Civic Issue
            </h2>
          </div>
          <p className="text-xs text-fg-muted mt-1">
            Attach photo/video evidence and the issue location (device GPS or a typed address).
          </p>
        </div>
        {onCancel && (
          <button
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-fg-muted hover:text-fg bg-card-muted hover:bg-line"
          >
            Cancel
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        
        {/* Category Picker Grid */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-2">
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
                      ? 'bg-primary/15 border-primary text-primary font-bold shadow-glow-cyan'
                      : 'bg-card-muted/60 hover:bg-card-muted border-line/80 text-fg-secondary'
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
              <div className="flex items-center gap-2 text-xs text-fg-muted px-1">
                <span className="w-3 h-3 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                Checking for nearby pothole reports...
              </div>
            )}
            {duplicateWarning && duplicateWarning.is_duplicate && (
              <div className="p-4 rounded-2xl bg-warning/15 border border-warning/50 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-warning font-bold text-sm">
                    <AlertCircle className="w-4 h-4" />
                    Nearby Pothole Already Reported
                  </div>
                  <button
                    type="button"
                    onClick={() => setDuplicateWarning(null)}
                    className="text-fg-muted hover:text-fg text-xs"
                  >
                    Dismiss
                  </button>
                </div>
                <p className="text-xs text-warning/80">
                  {duplicateWarning.message}
                </p>
                {duplicateWarning.nearest_complaint && (
                  <div className="text-xs text-fg-secondary bg-card/60 p-2 rounded-xl border border-line">
                    <span className="font-mono text-primary font-bold">{duplicateWarning.nearest_complaint.tracking_number}</span>
                    {' '}— {duplicateWarning.nearest_complaint.title}
                    <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-card-muted text-fg-secondary">
                      {duplicateWarning.nearest_complaint.status}
                    </span>
                  </div>
                )}
                <p className="text-[11px] text-warning/60">
                  You may still submit if this is a different or more severe pothole.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Title & Description */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-1.5">
              2. Complaint Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Hazardous deep pothole on MG Road near Bus Stop #4"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-page border border-line text-fg placeholder-fg-muted text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-1.5">
              3. Issue Description & Details *
            </label>
            <textarea
              required
              rows={3}
              placeholder="Provide exact details (e.g. causing severe traffic bottlenecks, overflowing since 2 days, water gushing out)..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-page border border-line text-fg placeholder-fg-muted text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-1.5">
              Municipal Ward *
            </label>
            <select
              required
              value={selectedWardId}
              onChange={(e) => { setSelectedWardId(e.target.value); setMapCoordinate(null); }}
              className="w-full px-3 py-2.5 rounded-xl bg-page border border-line text-fg text-sm focus:border-primary outline-none"
            >
              <option value="">Select the ward where the issue is…</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {wardLabel(w.ward_number, w.name)}
                  {w.verification_status === 'NEEDS_OFFICIAL_VERIFICATION' ? ' (pending official verification)' : ''}
                </option>
              ))}
            </select>
            {wardsError && <p className="mt-1 text-[11px] text-danger">Wards unavailable: {wardsError}</p>}
            {!wardsError && wards.length === 0 && (
              <p className="mt-1 text-[11px] text-warning">No wards have been imported yet.</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-1.5">
              {/* GAP 11: Adapt label for pothole severity */}
              {isPothole ? 'Pothole Severity *' : 'Urgency / Priority'}
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
              className="w-full px-3 py-2.5 rounded-xl bg-page border border-line text-fg text-sm focus:border-primary outline-none"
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
        <div className="p-5 rounded-2xl bg-page/80 border border-primary/20">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-fg flex items-center gap-2">
                <Camera className="w-4 h-4 text-primary" />
                4. Visual Evidence (optional)
              </h3>
              <p className="text-xs text-fg-muted">
                Use your camera or attach a file. All evidence is reviewed by municipal staff.
              </p>
            </div>
            {camera.capturedPhoto || camera.recordedVideo || uploadedFile ? (
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-success/15 text-success border border-success/30 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Evidence Attached
              </span>
            ) : null}
          </div>

          {/* Camera Viewfinder Stream */}
          {camera.isStreaming && (
            <div className="relative rounded-2xl overflow-hidden bg-black border-2 border-primary/60 mb-4 max-w-md mx-auto aspect-video">
              <video
                ref={camera.videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />

              {/* Viewfinder crosshairs */}
              <div className="absolute inset-0 pointer-events-none border border-primary/20 m-4 rounded-xl flex items-center justify-center">
                <div className="w-8 h-8 border-t-2 border-b-2 border-primary/60" />
                <div className="w-8 h-8 border-l-2 border-r-2 border-primary/60 absolute" />
              </div>

              {camera.isRecording && (
                <div className="absolute top-3 left-3 bg-danger/15 text-fg px-3 py-1 rounded-full text-xs font-bold flex items-center gap-2 animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-card" />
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
                      className="px-4 py-2 rounded-full bg-primary text-primary-fg font-bold text-xs flex items-center gap-1.5 shadow-lg hover:bg-primary-hover"
                    >
                      <Camera className="w-4 h-4" /> Snap Photo
                    </button>
                    <button
                      type="button"
                      onClick={camera.startVideoRecording}
                      className="px-4 py-2 rounded-full bg-danger text-primary-fg font-bold text-xs flex items-center gap-1.5 shadow-lg hover:bg-danger/90"
                    >
                      <Video className="w-4 h-4" /> Record Video
                    </button>
                    <button
                      type="button"
                      onClick={camera.stopCamera}
                      className="px-3 py-2 rounded-full bg-card-muted/90 text-fg-secondary font-bold text-xs hover:bg-line"
                    >
                      Close
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={camera.stopVideoRecording}
                    className="px-5 py-2.5 rounded-full bg-danger text-primary-fg font-bold text-xs flex items-center gap-1.5 shadow-xl animate-pulse"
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
                className="px-4 py-2 rounded-xl bg-primary/15 hover:bg-primary/15 text-primary border border-primary/40 text-xs font-bold flex items-center gap-2 transition-all"
              >
                <Camera className="w-4 h-4 text-primary" />
                Capture Photo with Camera
              </button>

              <button
                type="button"
                onClick={() => camera.startCamera('environment')}
                className="px-4 py-2 rounded-xl bg-info/15 hover:bg-info/15 text-info border border-info/40 text-xs font-bold flex items-center gap-2 transition-all"
              >
                <Video className="w-4 h-4 text-info" />
                Record Video Evidence
              </button>

              <label className="px-4 py-2 rounded-xl bg-card-muted hover:bg-line text-fg-secondary border border-line text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all">
                <Upload className="w-4 h-4 text-fg-muted" />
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
            <div className="mt-3 text-xs text-warning bg-warning/15 border border-warning/60 p-2.5 rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {camera.error}
            </div>
          )}

          {/* Evidence Preview Box */}
          {(camera.photoPreviewUrl || camera.videoPreviewUrl || uploadedPreview) && (
            <div className="mt-4 p-3 rounded-xl bg-card border border-line flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {camera.photoPreviewUrl && (
                  <img
                    src={camera.photoPreviewUrl}
                    alt="Evidence Preview"
                    className="w-16 h-16 rounded-lg object-cover border border-primary/40"
                  />
                )}
                {camera.videoPreviewUrl && (
                  <video
                    src={camera.videoPreviewUrl}
                    controls
                    className="w-20 h-16 rounded-lg object-cover border border-primary/40"
                  />
                )}
                {uploadedPreview && !camera.photoPreviewUrl && !camera.videoPreviewUrl && (
                  <img
                    src={uploadedPreview}
                    alt="Upload Preview"
                    className="w-16 h-16 rounded-lg object-cover border border-line"
                  />
                )}

                <div>
                  <div className="text-xs font-bold text-fg flex items-center gap-1.5">
                    {camera.capturedPhoto || camera.recordedVideo ? (
                      <span className="text-primary flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" /> Camera Capture
                      </span>
                    ) : (
                      <span className="text-fg-secondary">Uploaded File</span>
                    )}
                  </div>
                  <div className="text-[11px] text-fg-muted mt-0.5">
                    Source: {camera.capturedPhoto || camera.recordedVideo ? 'CAMERA_CAPTURE' : 'UPLOADED_FILE'}
                  </div>
                  <div className="text-[10px] text-fg-muted mt-0.5">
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
                className="text-xs text-danger hover:underline px-2"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        {/* Real Geolocation & Location Acquisition */}
        <div className="p-5 rounded-2xl bg-page/80 border border-primary/20">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-fg flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary" />
                5. Issue Location *
              </h3>
              <p className="text-xs text-fg-muted">
                Capture device GPS (browser permission required), or type the address below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setMapCoordinate(null); geo.requestLocation(); }}
              disabled={geo.isLoading}
              className="px-3.5 py-1.5 rounded-xl bg-primary/15 hover:bg-primary/15 text-primary border border-primary/40 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              {geo.isLoading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <MapPin className="w-3.5 h-3.5" />
              )}
              {hasGps ? 'Re-capture GPS' : 'Capture Device GPS'}
            </button>
          </div>

          <div className="mt-4 space-y-2">
            <div>
              <p className="text-xs font-semibold text-fg">Or select a point on the ward map</p>
              <p className="mt-1 text-[11px] text-fg-muted">The map opens at the selected ward's recorded centre. Click the issue location to set a point.</p>
            </div>
            <ComplaintLocationPicker center={mapCenter} value={mapCoordinate || (hasGps ? { latitude: geo.latitude!, longitude: geo.longitude! } : null)} onChange={setMapCoordinate} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-card border border-line">
              <span className="text-fg-muted block text-[10px] uppercase font-bold">Latitude & Longitude:</span>
              {hasLocation ? (
                <span className="font-mono text-primary font-bold">
                  {selectedLatitude!.toFixed(6)}, {selectedLongitude!.toFixed(6)}
                </span>
              ) : (
                <span className="text-fg-muted font-semibold">Not captured</span>
              )}
              {geo.accuracy && (
                <span className="text-fg-muted block text-[10px] mt-0.5">
                  Accuracy: ±{geo.accuracy} meters
                </span>
              )}
            </div>

            <div className="p-3 rounded-xl bg-card border border-line">
              <span className="text-fg-muted block text-[10px] uppercase font-bold">Location Source:</span>
              {mapCoordinate ? (
                <span className="text-success font-bold flex items-center gap-1 mt-0.5"><MapPin className="w-3.5 h-3.5" /> Map selection</span>
              ) : hasGps ? (
                <span className="text-success font-bold flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5" /> Device GPS
                </span>
              ) : (
                <span className="text-warning font-bold mt-0.5 block">
                  No GPS: the typed address will be used
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <div>
              <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                Street / Area Address{hasLocation ? '' : ' *'}:
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, area and locality of the issue"
                className="w-full px-3 py-2 rounded-xl bg-card border border-line text-fg text-xs outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-fg-secondary mb-1">
                Nearest Landmark:
              </label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="A nearby landmark (optional)"
                className="w-full px-3 py-2 rounded-xl bg-card border border-line text-fg text-xs outline-none focus:border-primary"
              />
            </div>
          </div>

          {geo.error && (
            <div className="mt-3 text-xs text-warning bg-warning/15 border border-warning/50 p-2.5 rounded-xl">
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
              className="px-5 py-2.5 rounded-xl text-xs font-bold text-fg-muted hover:text-fg bg-card-muted"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-3 rounded-xl font-extrabold text-sm text-primary-fg bg-gradient-to-r from-primary via-info to-success hover:from-primary hover:to-success shadow-glow-cyan flex items-center gap-2 transition-all disabled:opacity-50"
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
