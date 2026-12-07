import type { Complaint, Department, Role, Ward } from '../types';

export interface PreviewActor {
  id: string;
  name: string;
  role: Role;
  designation: string;
  ward_id?: string;
  ward_number?: number;
  ward_name?: string;
  department_id?: string;
  department_name?: string;
}

export interface PreviewEngineer {
  id: string;
  name: string;
  designation: string;
  department_id: string;
  department_name: string;
  ward_ids: string[];
  active_tasks: number;
  specialty: string;
}

const svgDataUri = (title: string, subtitle: string, accent: string, bg: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="#0b1120"/>
      </linearGradient>
    </defs>
    <rect width="800" height="450" fill="url(#g)"/>
    <circle cx="660" cy="95" r="120" fill="${accent}" opacity="0.14"/>
    <rect x="44" y="42" width="168" height="30" rx="15" fill="${accent}" opacity="0.2" stroke="${accent}" stroke-width="1.5"/>
    <text x="128" y="62" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="12" font-weight="700" fill="${accent}">PREVIEW EVIDENCE</text>
    <path d="M120 330 Q290 250 410 315 T700 290 L700 390 L120 390 Z" fill="#1e293b" stroke="#334155" stroke-width="2"/>
    <ellipse cx="385" cy="332" rx="88" ry="26" fill="#020617" stroke="${accent}" stroke-width="2.5" stroke-dasharray="6 4"/>
    <text x="48" y="145" font-family="Inter,Arial,sans-serif" font-size="28" font-weight="800" fill="#f8fafc">${title}</text>
    <text x="48" y="180" font-family="Inter,Arial,sans-serif" font-size="15" fill="#94a3b8">${subtitle}</text>
    <text x="48" y="420" font-family="monospace" font-size="12" fill="#64748b">CIVICLINK PREVIEW MEDIA • NOT STORED IN SUPABASE</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

export const PREVIEW_IMAGES = {
  potholeBefore: svgDataUri(
    'Road Pothole Hazard (Before)',
    'Deep asphalt crater near Ward 12 Main Junction • GPS tagged',
    '#22d3ee',
    '#131c33',
  ),
  potholeAfter: svgDataUri(
    'Bituminous Road Patch (After)',
    'Compacted hot-mix repair & lane markings restored • Verified',
    '#34d399',
    '#0f2922',
  ),
  waterLeak: svgDataUri(
    'Mainline Pipe Leakage',
    'Sub-surface valve seepage on MG Road • Active field team',
    '#60a5fa',
    '#111c36',
  ),
  streetlight: svgDataUri(
    'LED Streetlight Outage',
    'Pole #44 feeder box fault near Sector 4 Park',
    '#fbbf24',
    '#271e12',
  ),
};

export const PREVIEW_WARDS: Ward[] = [
  {
    id: 'preview-ward-12',
    ward_number: 12,
    name: 'Shivaji Nagar Central [PREVIEW]',
    zone: 'Zone B - Central',
    health_score: 84,
    population: 68400,
    area_sq_km: 4.2,
    counselor_name: 'Asha Kulkarni [PREVIEW]',
    center_latitude: 18.5308,
    center_longitude: 73.8475,
    verification_status: 'VERIFIED_NAME_PRESENT',
    data_source: 'PREVIEW_ISOLATED',
  },
  {
    id: 'preview-ward-07',
    ward_number: 7,
    name: 'Kothrud West [PREVIEW]',
    zone: 'Zone A - West',
    health_score: 79,
    population: 74200,
    area_sq_km: 5.1,
    counselor_name: 'Ramesh Deshmukh [PREVIEW]',
    center_latitude: 18.5074,
    center_longitude: 73.8077,
    verification_status: 'VERIFIED_NAME_PRESENT',
    data_source: 'PREVIEW_ISOLATED',
  },
  {
    id: 'preview-ward-19',
    ward_number: 19,
    name: 'Viman Nagar East [PREVIEW]',
    zone: 'Zone C - East',
    health_score: 88,
    population: 59100,
    area_sq_km: 3.9,
    counselor_name: 'Meera Joshi [PREVIEW]',
    center_latitude: 18.5679,
    center_longitude: 73.9143,
    verification_status: 'VERIFIED_NAME_PRESENT',
    data_source: 'PREVIEW_ISOLATED',
  },
];

export const PREVIEW_DEPARTMENTS: Department[] = [
  {
    id: 'preview-dept-pwd',
    code: 'PWD',
    name: 'Public Works & Roads [PREVIEW]',
    description: 'Road resurfacing, pothole patching, footpaths & stormwater drains',
    head_officer_name: 'Rajeshwari Nair, IAS [PREVIEW]',
    sla_hours_default: 48,
    data_source: 'PREVIEW_ISOLATED',
  },
  {
    id: 'preview-dept-wtr',
    code: 'WTR',
    name: 'Water Supply & Drainage [PREVIEW]',
    description: 'Pipeline leaks, pressure faults, and drainage desilting',
    head_officer_name: 'Rajeshwari Nair, IAS [PREVIEW]',
    sla_hours_default: 24,
    data_source: 'PREVIEW_ISOLATED',
  },
  {
    id: 'preview-dept-pwr',
    code: 'PWR',
    name: 'Streetlights & Electrical [PREVIEW]',
    description: 'Feeder pillars, LED pole maintenance & public lighting',
    head_officer_name: 'Vikram Sawant [PREVIEW]',
    sla_hours_default: 36,
    data_source: 'PREVIEW_ISOLATED',
  },
  {
    id: 'preview-dept-san',
    code: 'SAN',
    name: 'Solid Waste & Sanitation [PREVIEW]',
    description: 'Waste collection, sweeping & public hygiene drives',
    head_officer_name: 'Sunita Patil [PREVIEW]',
    sla_hours_default: 24,
    data_source: 'PREVIEW_ISOLATED',
  },
];

export const PREVIEW_ACTORS: Record<Role, PreviewActor> = {
  CITIZEN: {
    id: 'preview-citizen-1',
    name: 'Ananya Sharma [PREVIEW]',
    role: 'CITIZEN',
    designation: 'Verified Ward 12 Resident',
    ward_id: 'preview-ward-12',
    ward_number: 12,
    ward_name: 'Shivaji Nagar Central [PREVIEW]',
  },
  NAGAR_SEVAK: {
    id: 'preview-ns-12',
    name: 'Asha Kulkarni [PREVIEW]',
    role: 'NAGAR_SEVAK',
    designation: 'Elected Ward Representative',
    ward_id: 'preview-ward-12',
    ward_number: 12,
    ward_name: 'Shivaji Nagar Central [PREVIEW]',
  },
  ENGINEER: {
    id: 'preview-eng-1',
    name: 'Er. Rohan Deshpande [PREVIEW]',
    role: 'ENGINEER',
    designation: 'Junior Road & Civil Engineer',
    department_id: 'preview-dept-pwd',
    department_name: 'Public Works & Roads [PREVIEW]',
  },
  OFFICER: {
    id: 'preview-off-1',
    name: 'Rajeshwari Nair [PREVIEW]',
    role: 'OFFICER',
    designation: 'Zonal Government Officer',
    department_id: 'preview-dept-pwd',
    department_name: 'Public Works & Roads [PREVIEW]',
  },
  ADMIN: {
    id: 'preview-admin-1',
    name: 'System Commissioner [PREVIEW]',
    role: 'ADMIN',
    designation: 'Municipal Control Administrator',
  },
};

export const PREVIEW_ENGINEERS: PreviewEngineer[] = [
  {
    id: 'preview-eng-1',
    name: 'Er. Rohan Deshpande [PREVIEW]',
    designation: 'Junior Road & Civil Engineer',
    department_id: 'preview-dept-pwd',
    department_name: 'Public Works & Roads [PREVIEW]',
    ward_ids: ['preview-ward-12', 'preview-ward-07'],
    active_tasks: 2,
    specialty: 'Bituminous road patching & pothole restoration',
  },
  {
    id: 'preview-eng-2',
    name: 'Er. Kavita More [PREVIEW]',
    designation: 'Assistant Hydraulic Engineer',
    department_id: 'preview-dept-wtr',
    department_name: 'Water Supply & Drainage [PREVIEW]',
    ward_ids: ['preview-ward-12', 'preview-ward-19'],
    active_tasks: 1,
    specialty: 'Pipeline pressure diagnostics & stormwater lines',
  },
  {
    id: 'preview-eng-3',
    name: 'Er. Siddharth Gokhale [PREVIEW]',
    designation: 'Electrical Grid Inspector',
    department_id: 'preview-dept-pwr',
    department_name: 'Streetlights & Electrical [PREVIEW]',
    ward_ids: ['preview-ward-12', 'preview-ward-07', 'preview-ward-19'],
    active_tasks: 3,
    specialty: 'LED feeder panels & street lighting circuits',
  },
];

const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString();
const hoursFromNow = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

export const INITIAL_PREVIEW_COMPLAINTS: Complaint[] = [
  {
    id: 'preview-c-101',
    tracking_number: 'CIV-2026-41082',
    title: '[PREVIEW] Water main seepage flooding FC Road footpath',
    description:
      'Continuous clean water leakage from underground supply valve near Gate 2 causing slippery pedestrian walkway.',
    category: 'WATER_LEAKAGE',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    citizen_id: 'preview-citizen-1',
    citizen_name: 'Ananya Sharma [PREVIEW]',
    ward_id: 'preview-ward-12',
    ward_name: 'Shivaji Nagar Central [PREVIEW]',
    ward_number: 12,
    department_id: 'preview-dept-wtr',
    department_name: 'Water Supply & Drainage [PREVIEW]',
    assigned_officer_id: 'preview-off-1',
    assigned_officer_name: 'Rajeshwari Nair [PREVIEW]',
    assigned_engineer_id: 'preview-eng-2',
    assigned_engineer_name: 'Er. Kavita More [PREVIEW]',
    latitude: 18.5262,
    longitude: 73.8414,
    location_source: 'GPS',
    is_gps_verified: true,
    address: 'Fergusson College Road, Near Gate 2, Shivaji Nagar',
    landmark: 'Opposite Metro Pillar 14',
    sla_deadline: hoursFromNow(14),
    is_closed_by_citizen: false,
    evidence_count: 1,
    primary_image_url: PREVIEW_IMAGES.waterLeak,
    created_at: hoursAgo(10),
    updated_at: hoursAgo(2),
    evidence: [
      {
        id: 'preview-ev-101',
        file_url: PREVIEW_IMAGES.waterLeak,
        file_type: 'image/svg+xml',
        file_size_bytes: 48200,
        source: 'CAMERA_CAPTURE',
        sha256_hash: 'preview_sha256_water_leak_8a4e91f0c3',
        latitude: 18.5262,
        longitude: 73.8414,
        captured_at: hoursAgo(10),
        verification_status: 'VERIFIED',
        verification_score: 0.94,
        verification_notes: 'Preview heuristic: GPS coordinates within Ward 12 boundary.',
        created_at: hoursAgo(10),
      },
    ],
    status_history: [
      {
        id: 'preview-h-101-1',
        to_status: 'SUBMITTED',
        remarks: 'Citizen submitted water leakage report with GPS coordinates.',
        changed_by_name: 'Ananya Sharma [PREVIEW]',
        changed_by_role: 'CITIZEN',
        created_at: hoursAgo(10),
      },
      {
        id: 'preview-h-101-2',
        from_status: 'SUBMITTED',
        to_status: 'ASSIGNED',
        remarks: 'Verified by Ward 12 Nagar Sevak and assigned to Er. Kavita More.',
        changed_by_name: 'Asha Kulkarni [PREVIEW]',
        changed_by_role: 'NAGAR_SEVAK',
        created_at: hoursAgo(7),
      },
      {
        id: 'preview-h-101-3',
        from_status: 'ASSIGNED',
        to_status: 'IN_PROGRESS',
        remarks: 'Valve isolated; pressure testing and gasket replacement underway.',
        changed_by_name: 'Er. Kavita More [PREVIEW]',
        changed_by_role: 'ENGINEER',
        created_at: hoursAgo(2),
      },
    ],
    comments: [
      {
        id: 'preview-cm-101',
        user_id: 'preview-eng-2',
        user_name: 'Er. Kavita More [PREVIEW]',
        user_role: 'ENGINEER',
        comment: 'Excavation crew arrived on site. Replacement flange scheduled for installation.',
        is_internal: false,
        created_at: hoursAgo(2),
      },
    ],
  },
  {
    id: 'preview-c-102',
    tracking_number: 'CIV-2026-39814',
    title: '[PREVIEW] Three LED streetlights dark along Sector 4 Lane',
    description:
      'Poles #43, #44, and #45 remain unlit after 7 PM, creating a blind spot near the school crossing.',
    category: 'STREETLIGHTS',
    status: 'WORK_COMPLETED_PENDING_VERIFICATION',
    priority: 'MEDIUM',
    citizen_id: 'preview-citizen-2',
    citizen_name: 'Vikram Gokhale [PREVIEW]',
    ward_id: 'preview-ward-12',
    ward_name: 'Shivaji Nagar Central [PREVIEW]',
    ward_number: 12,
    department_id: 'preview-dept-pwr',
    department_name: 'Streetlights & Electrical [PREVIEW]',
    assigned_officer_id: 'preview-off-1',
    assigned_officer_name: 'Rajeshwari Nair [PREVIEW]',
    assigned_engineer_id: 'preview-eng-3',
    assigned_engineer_name: 'Er. Siddharth Gokhale [PREVIEW]',
    latitude: 18.5335,
    longitude: 73.851,
    location_source: 'MANUAL',
    is_gps_verified: false,
    address: 'Sector 4 Cross Lane, Shivaji Nagar',
    landmark: 'Near Model High School Gate',
    sla_deadline: hoursFromNow(18),
    resolution_notes: 'Replaced burnt timer contactor in Feeder Box #12B; all 3 LED fixtures tested operational.',
    resolution_evidence_url: PREVIEW_IMAGES.potholeAfter,
    is_closed_by_citizen: false,
    evidence_count: 1,
    primary_image_url: PREVIEW_IMAGES.streetlight,
    created_at: hoursAgo(26),
    updated_at: hoursAgo(1),
    evidence: [
      {
        id: 'preview-ev-102',
        file_url: PREVIEW_IMAGES.streetlight,
        file_type: 'image/svg+xml',
        file_size_bytes: 41000,
        source: 'UPLOADED_FILE',
        sha256_hash: 'preview_sha256_streetlight_19d2b',
        verification_status: 'NEEDS_REVIEW',
        verification_score: 0.72,
        verification_notes: 'Manual map pin used; awaiting visual confirmation.',
        created_at: hoursAgo(26),
      },
    ],
    status_history: [
      {
        id: 'preview-h-102-1',
        to_status: 'SUBMITTED',
        remarks: 'Citizen reported streetlight outage.',
        changed_by_name: 'Vikram Gokhale [PREVIEW]',
        changed_by_role: 'CITIZEN',
        created_at: hoursAgo(26),
      },
      {
        id: 'preview-h-102-2',
        from_status: 'SUBMITTED',
        to_status: 'ASSIGNED',
        remarks: 'Assigned to Electrical Grid Inspector for feeder inspection.',
        changed_by_name: 'Asha Kulkarni [PREVIEW]',
        changed_by_role: 'NAGAR_SEVAK',
        created_at: hoursAgo(20),
      },
      {
        id: 'preview-h-102-3',
        from_status: 'ASSIGNED',
        to_status: 'IN_PROGRESS',
        remarks: 'Fault traced to Feeder Box #12B contactor.',
        changed_by_name: 'Er. Siddharth Gokhale [PREVIEW]',
        changed_by_role: 'ENGINEER',
        created_at: hoursAgo(6),
      },
      {
        id: 'preview-h-102-4',
        from_status: 'IN_PROGRESS',
        to_status: 'WORK_COMPLETED_PENDING_VERIFICATION',
        remarks: 'Contactor replaced and dusk-to-dawn relay verified. Ready for Nagar Sevak approval.',
        changed_by_name: 'Er. Siddharth Gokhale [PREVIEW]',
        changed_by_role: 'ENGINEER',
        created_at: hoursAgo(1),
      },
    ],
    comments: [],
  },
];
