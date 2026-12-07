import React, { useState } from 'react';
import {
  AlertCircle, ArrowRight, Camera, CheckCircle2, MapPin,
  Sparkles, Upload
} from 'lucide-react';
import type { Complaint, ComplaintCategory, ComplaintPriority } from '../../types';
import { ComplaintLocationPicker } from '../../components/maps/ComplaintLocationPicker';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useComplaintPreview } from '../complaintPreviewStore';
import { PREVIEW_ACTORS, PREVIEW_IMAGES, PREVIEW_WARDS } from '../previewData';

const CATEGORIES: { value: ComplaintCategory; label: string; icon: string }[] = [
  { value: 'ROADS_POTHOLES', label: 'Roads & Potholes', icon: '🛣️' },
  { value: 'WATER_LEAKAGE', label: 'Water Supply Leakage', icon: '🚰' },
  { value: 'GARBAGE_WASTE', label: 'Garbage & Solid Waste', icon: '🗑️' },
  { value: 'STREETLIGHTS', label: 'Streetlights & Electrical', icon: '💡' },
  { value: 'DRAINAGE', label: 'Drainage & Desilting', icon: '🌊' },
  { value: 'SANITATION', label: 'Sanitation & Hygiene', icon: '🧹' },
];

export const CitizenSubmitPreview: React.FC = () => {
  const { submitComplaint, setActiveScreen, complaints } = useComplaintPreview();

  const [category, setCategory] = useState<ComplaintCategory>('ROADS_POTHOLES');
  const [wardId, setWardId] = useState<string>(PREVIEW_WARDS[0].id);
  const [priority, setPriority] = useState<ComplaintPriority>('HIGH');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [locationSource, setLocationSource] = useState<'GPS' | 'MANUAL'>('GPS');
  const [coord, setCoord] = useState<{ latitude: number; longitude: number } | null>({
    latitude: 18.5308,
    longitude: 73.8475,
  });
  const [evidenceUrl, setEvidenceUrl] = useState<string>(PREVIEW_IMAGES.potholeBefore);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRecord, setSubmittedRecord] = useState<Complaint | null>(null);

  const selectedWard = PREVIEW_WARDS.find((w) => w.id === wardId) ?? PREVIEW_WARDS[0];

  const handlePrefillPothole = () => {
    setCategory('ROADS_POTHOLES');
    setWardId(PREVIEW_WARDS[0].id);
    setPriority('HIGH');
    setTitle('[PREVIEW] Deep pothole near Ward 12 Bus Stop #4');
    setDescription(
      'Wide 1.2m asphalt pothole filled with rainwater on the main carriageway, causing severe braking hazards for two-wheelers.',
    );
    setAddress('JM Road, Near Bus Stop #4, Shivaji Nagar');
    setLandmark('Opposite Civic Medical Plaza');
    setLocationSource('GPS');
    setCoord({ latitude: 18.5308, longitude: 73.8475 });
    setEvidenceUrl(PREVIEW_IMAGES.potholeBefore);
    setErrorMsg(null);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvidenceUrl(URL.createObjectURL(file));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (title.trim().length < 5) {
      setErrorMsg('Complaint title must be at least 5 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setErrorMsg('Please enter a detailed description (minimum 10 characters).');
      return;
    }
    if (!address.trim() && !coord) {
      setErrorMsg('Provide GPS/map coordinates or a street address.');
      return;
    }

    const created = submitComplaint({
      title,
      description,
      category,
      ward_id: wardId,
      priority,
      address: address || `Ward #${selectedWard.ward_number} GPS Pin`,
      landmark,
      latitude: coord?.latitude ?? null,
      longitude: coord?.longitude ?? null,
      location_source: locationSource,
      evidence_url: evidenceUrl,
      evidence_source: locationSource === 'GPS' ? 'CAMERA_CAPTURE' : 'UPLOADED_FILE',
    });

    setSubmittedRecord(created);
  };

  const nearbyPotholes = complaints.filter(
    (c) => c.category === 'ROADS_POTHOLES' && c.ward_id === wardId && c.status !== 'CLOSED',
  );

  return (
    <div className="space-y-6">
      {/* Citizen Header */}
      <div className="rounded-3xl border border-primary/25 bg-gradient-to-r from-card via-primary/10 to-card p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            Screen 1 • Citizen Portal ({PREVIEW_ACTORS.CITIZEN.name})
          </div>
          <h1 className="mt-1 text-2xl font-black text-fg">Submit a Civic Complaint</h1>
          <p className="text-xs sm:text-sm text-fg-secondary mt-1">
            Validated submissions receive a unique tracking ID and appear immediately across Nagar Sevak, Officer & Admin views.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrefillPothole}
          className="inline-flex items-center gap-2 rounded-2xl border border-primary/40 bg-primary/15 px-4 py-2.5 text-xs font-extrabold text-primary hover:bg-primary/25 transition-all"
        >
          <Sparkles className="w-4 h-4" />
          Prefill Pothole Scenario
        </button>
      </div>

      {/* Confirmation Card after submission */}
      {submittedRecord && (
        <div className="rounded-3xl border border-success/50 bg-success/10 p-6 shadow-xl space-y-4 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-success/20 text-success flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-success">
                  Preview Complaint Registered
                </div>
                <div className="text-lg font-black text-fg flex flex-wrap items-center gap-2 mt-0.5">
                  <span>Unique ID:</span>
                  <span className="font-mono text-primary bg-page px-2.5 py-0.5 rounded-lg border border-primary/40">
                    {submittedRecord.tracking_number}
                  </span>
                  <StatusBadge status={submittedRecord.status} type="complaint" />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveScreen('CITIZEN_MY_COMPLAINTS')}
                className="rounded-xl border border-line bg-card px-4 py-2 text-xs font-bold text-fg hover:bg-card-muted"
              >
                View in My Complaints
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('NAGAR_SEVAK_MANAGE')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-warning px-4 py-2 text-xs font-extrabold text-primary-fg hover:bg-warning/90 shadow-md"
              >
                Next: Open Nagar Sevak Dashboard <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <p className="text-xs text-fg-secondary">
            <strong>{submittedRecord.tracking_number}</strong> is now live in local preview state across all five role dashboards (not persisted to Supabase).
          </p>
        </div>
      )}

      {/* Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-line bg-card/90 p-6 sm:p-8 shadow-xl space-y-6"
      >
        {errorMsg && (
          <div className="rounded-2xl border border-danger/40 bg-danger/15 p-3.5 text-xs text-danger font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {/* Category */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-2.5">
            1. Issue Category *
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {CATEGORIES.map((cat) => {
              const selected = category === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition-all ${
                    selected
                      ? 'border-primary bg-primary/15 text-primary shadow-glow-cyan font-bold'
                      : 'border-line bg-page/70 text-fg-secondary hover:bg-card-muted'
                  }`}
                >
                  <span className="text-xl">{cat.icon}</span>
                  <span className="text-xs leading-tight">{cat.label}</span>
                </button>
              );
            })}
          </div>
          {category === 'ROADS_POTHOLES' && nearbyPotholes.length > 0 && (
            <div className="mt-3 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2 text-xs text-warning flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Duplicate check (preview): {nearbyPotholes.length} active pothole report(s) exist in Ward #{selectedWard.ward_number}. You may still submit if distinct.
            </div>
          )}
        </div>

        {/* Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-1.5">
              2. Complaint Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Deep pothole near Ward 12 Bus Stop #4"
              className="w-full rounded-xl border border-line bg-page px-4 py-2.5 text-sm text-fg placeholder-fg-muted outline-none focus:border-primary"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-1.5">
              3. Description & Impact *
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe size, traffic/safety risk, and duration..."
              className="w-full rounded-xl border border-line bg-page px-4 py-2.5 text-sm text-fg placeholder-fg-muted outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-1.5">
              Municipal Ward *
            </label>
            <select
              value={wardId}
              onChange={(e) => {
                const next = e.target.value;
                setWardId(next);
                const w = PREVIEW_WARDS.find((item) => item.id === next);
                if (w?.center_latitude && w?.center_longitude) {
                  setCoord({ latitude: w.center_latitude, longitude: w.center_longitude });
                }
              }}
              className="w-full rounded-xl border border-line bg-page px-3.5 py-2.5 text-sm text-fg outline-none focus:border-primary"
            >
              {PREVIEW_WARDS.map((w) => (
                <option key={w.id} value={w.id}>
                  Ward #{w.ward_number} — {w.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-fg-secondary mb-1.5">
              Severity / Priority *
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
              className="w-full rounded-xl border border-line bg-page px-3.5 py-2.5 text-sm text-fg outline-none focus:border-primary"
            >
              <option value="LOW">Low — Routine maintenance</option>
              <option value="MEDIUM">Medium — Moderate inconvenience</option>
              <option value="HIGH">High — Vehicle/pedestrian hazard</option>
              <option value="CRITICAL">Critical — Immediate safety threat</option>
            </select>
          </div>
        </div>

        {/* Evidence + Map Location */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Evidence Preview */}
          <div className="rounded-2xl border border-line bg-page p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fg-secondary flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-primary" /> 4. Photo Evidence Preview
              </h3>
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/15 px-3 py-1.5 text-xs font-bold text-primary cursor-pointer hover:bg-primary/25">
                <Upload className="w-3.5 h-3.5" /> Choose Image
                <input type="file" accept="image/*" onChange={handleFilePick} className="hidden" />
              </label>
            </div>
            <div className="rounded-xl overflow-hidden border border-line bg-card">
              <img src={evidenceUrl} alt="Evidence preview" className="w-full h-52 object-cover" />
            </div>
            <p className="text-[11px] text-fg-muted">
              Preview uses sample civic hazard imagery or a local file object URL (never uploaded externally).
            </p>
          </div>

          {/* Location Picker */}
          <div className="rounded-2xl border border-line bg-page p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fg-secondary flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" /> 5. Issue Location
              </h3>
              <div className="flex items-center gap-1 rounded-lg bg-card p-1 border border-line text-[11px]">
                <button
                  type="button"
                  onClick={() => setLocationSource('GPS')}
                  className={`px-2 py-0.5 rounded font-bold ${
                    locationSource === 'GPS' ? 'bg-primary text-primary-fg' : 'text-fg-muted'
                  }`}
                >
                  GPS Pin
                </button>
                <button
                  type="button"
                  onClick={() => setLocationSource('MANUAL')}
                  className={`px-2 py-0.5 rounded font-bold ${
                    locationSource === 'MANUAL' ? 'bg-primary text-primary-fg' : 'text-fg-muted'
                  }`}
                >
                  Manual
                </button>
              </div>
            </div>

            <ComplaintLocationPicker
              center={
                selectedWard.center_latitude && selectedWard.center_longitude
                  ? { latitude: selectedWard.center_latitude, longitude: selectedWard.center_longitude }
                  : null
              }
              value={coord}
              onChange={(next) => setCoord(next)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street / Area address *"
                className="rounded-xl border border-line bg-card px-3 py-2 text-fg outline-none focus:border-primary"
              />
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Nearest landmark (optional)"
                className="rounded-xl border border-line bg-card px-3 py-2 text-fg outline-none focus:border-primary"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
          <span className="text-xs text-fg-muted">
            Click <strong>Prefill Pothole Scenario</strong> above or enter custom details to generate a live preview tracking ID.
          </span>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-primary via-info to-success px-6 py-3 text-sm font-extrabold text-primary-fg shadow-glow-cyan hover:opacity-95 transition-all"
          >
            Submit Preview Complaint <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};
