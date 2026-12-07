export type Role = 'CITIZEN' | 'NAGAR_SEVAK' | 'OFFICER' | 'ENGINEER' | 'ADMIN';

export type Permission = 'VIEW' | 'CREATE' | 'EDIT' | 'DELETE' | 'UPDATE' | 'ASSIGN' | 'APPROVE' | 'PUBLISH' | 'MANAGE';

export type ComplaintCategory =
  | 'GARBAGE_WASTE'
  | 'ROADS_POTHOLES'
  | 'STREETLIGHTS'
  | 'WATER_LEAKAGE'
  | 'DRAINAGE'
  | 'SANITATION'
  | 'PUBLIC_PROPERTY'
  | 'ELECTRICITY'
  | 'HEALTH'
  | 'OTHER';

export type ComplaintStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'VERIFIED_BY_OFFICER'
  | 'APPROVED_BY_NAGAR_SEVAK'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'ON_HOLD'
  | 'WORK_COMPLETED_PENDING_VERIFICATION'
  | 'RESOLVED'
  | 'REWORK'
  | 'REOPENED'
  | 'CLOSED'
  | 'REJECTED';

export type ComplaintPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type EvidenceSource = 'CAMERA_CAPTURE' | 'UPLOADED_FILE';

export type VerificationStatus = 'VERIFIED' | 'SUSPICIOUS' | 'NEEDS_REVIEW' | 'UNVERIFIED';

export type ProjectStatus = 'PLANNED' | 'APPROVED' | 'IN_PROGRESS' | 'DELAYED' | 'COMPLETED' | 'CANCELLED';

export type MilestoneStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'DELAYED';

export type EmergencyStatus = 'AVAILABLE' | 'BUSY' | 'OFFLINE' | 'UNKNOWN';

export interface User {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  role: Role;
  ward_id?: string;
  ward_name?: string;
  ward_number?: number;
  department_id?: string;
  department_name?: string;
  organization_name?: string;
  designation?: string;
  avatar_url?: string;
  is_active: boolean;
  is_verified: boolean;
}

/** Unknown values are null (never invented); render them as "Data unavailable". */
export interface Ward {
  id: string;
  ward_number: number;
  name: string;
  zone: string | null;
  health_score: number | null;
  /** Census 2011 population, per the 2022 ward formation */
  population: number | null;
  population_sc?: number | null;
  population_st?: number | null;
  /** Computed from the imported boundary polygon */
  area_sq_km: number | null;
  counselor_name?: string | null;
  has_boundary?: boolean;
  center_latitude: number | null;
  center_longitude: number | null;
  lgd_ward_code?: number | null;
  census_town_code?: string | null;
  /** VERIFIED_NAME_PRESENT | NEEDS_OFFICIAL_VERIFICATION */
  verification_status?: string | null;
  data_source?: string | null;
}

export interface WardBoundaryCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    id: string;
    geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: unknown };
    properties: {
      ward_id: string;
      ward_number: number;
      name: string;
      population: number | null;
      lgd_ward_code: number | null;
      verification_status: string | null;
    };
  }>;
}

export interface IntegrationInfo {
  enabled: boolean;
  missing_settings: string[];
  provider?: string;
  requested_provider?: string;
  active_provider?: string;
  note?: string | null;
}

export type IntegrationStatus = Record<'storage' | 'email' | 'sms' | 'maps' | 'evidence_verification', IntegrationInfo>;

export interface Department {
  id: string;
  code: string;
  name: string;
  description?: string;
  head_officer_name?: string;
  contact_email?: string;
  contact_phone?: string;
  /** null = the department has not defined an SLA */
  sla_hours_default: number | null;
  data_source?: string | null;
}

export interface ComplaintEvidence {
  id: string;
  file_url: string;
  thumbnail_url?: string;
  file_type: string;
  file_size_bytes: number;
  source: EvidenceSource;
  sha256_hash?: string;
  latitude?: number;
  longitude?: number;
  captured_at?: string;
  verification_status: VerificationStatus;
  verification_score: number;
  verification_notes?: string;
  created_at: string;
}

export interface ComplaintStatusHistory {
  id: string;
  from_status?: ComplaintStatus;
  to_status: ComplaintStatus;
  remarks?: string;
  changed_by_name?: string;
  changed_by_role?: string;
  created_at: string;
}

export interface ComplaintComment {
  id: string;
  user_id: string;
  user_name: string;
  user_role: string;
  comment: string;
  is_internal: boolean;
  created_at: string;
}

export interface Complaint {
  id: string;
  tracking_number: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  citizen_id: string;
  citizen_name?: string;
  ward_id: string;
  ward_name?: string;
  ward_number?: number;
  department_id?: string;
  department_name?: string;
  assigned_officer_id?: string;
  assigned_officer_name?: string;
  assigned_engineer_id?: string;
  assigned_engineer_name?: string;
  /** null when the citizen entered the address manually */
  latitude: number | null;
  longitude: number | null;
  /** 'GPS' | 'MANUAL'; null for legacy records */
  location_source?: string | null;
  is_gps_verified?: boolean;
  address?: string;
  landmark?: string;
  sla_deadline?: string;
  resolved_at?: string;
  resolution_notes?: string;
  resolution_evidence_url?: string;
  citizen_rating?: number;
  citizen_feedback?: string;
  is_closed_by_citizen: boolean;
  evidence_count: number;
  primary_image_url?: string;
  created_at: string;
  updated_at: string;
  evidence?: ComplaintEvidence[];
  status_history?: ComplaintStatusHistory[];
  comments?: ComplaintComment[];
}

export interface ProjectMilestone {
  id: string;
  project_id: string;
  title: string;
  description?: string;
  due_date?: string;
  completion_date?: string;
  status: MilestoneStatus;
  weightage_pct: number;
  order_index: number;
}

export interface ProjectUpdate {
  id: string;
  project_id: string;
  author_id?: string;
  author_name: string;
  author_role: string;
  title: string;
  summary: string;
  progress_pct_reported?: number;
  evidence_media_urls?: string;
  created_at: string;
}

export interface Project {
  id: string;
  code: string;
  title: string;
  description: string;
  ward_id: string;
  ward_name?: string;
  ward_number?: number;
  department_id?: string;
  department_name?: string;
  location_name: string;
  latitude?: number;
  longitude?: number;
  status: ProjectStatus;
  progress_pct: number;
  budget_inr: number;
  spent_inr: number;
  nagar_sevak_id?: string;
  nagar_sevak_name?: string;
  engineer_id?: string;
  engineer_name?: string;
  contractor_id?: string;
  contractor_name?: string;
  start_date?: string;
  expected_completion?: string;
  actual_completion?: string;
  cover_image_url?: string;
  created_at: string;
  updated_at: string;
  milestones?: ProjectMilestone[];
  updates?: ProjectUpdate[];
}

export interface DevelopmentReel {
  id: string;
  title: string;
  description?: string;
  video_url: string;
  thumbnail_url?: string;
  /** read from the uploaded file; null if unknown */
  duration_seconds: number | null;
  ward_id: string;
  ward_name?: string;
  ward_number?: number;
  project_id?: string;
  project_title?: string;
  author_id: string;
  author_name?: string;
  author_role?: string;
  is_official_verified: boolean;
  is_published: boolean;
  views_count: number;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  is_liked_by_me?: boolean;
  is_saved_by_me?: boolean;
  created_at: string;
}

export interface ReelComment {
  id: string;
  reel_id: string;
  user_id: string;
  user_name: string;
  comment: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  ward_id?: string;
  ward_name?: string;
  ward_number?: number;
  department_id?: string;
  department_name?: string;
  author_id?: string;
  author_name?: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  status: 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED';
  publish_date: string;
  expiry_date?: string;
  attachment_url?: string;
  is_pinned: boolean;
  created_at: string;
}

export interface CleaningSchedule {
  id: string;
  ward_id: string;
  ward_name?: string;
  ward_number?: number;
  area_name: string;
  route_details?: string;
  service_type: string;
  schedule_date: string;
  start_time: string;
  end_time: string;
  assigned_team: string;
  supervisor_name?: string;
  supervisor_contact?: string;
  status: string;
  created_at: string;
}

export interface EmergencyService {
  id: string;
  category: string;
  name: string;
  helpline_number: string;
  alternate_number?: string;
  address?: string;
  ward_id?: string;
  ward_name?: string;
  latitude?: number;
  longitude?: number;
  availability_status: EmergencyStatus;
  is_live_connected: boolean;
  average_response_mins: number | null;
  operational_hours: string | null;
  notes?: string;
  updated_at: string;
}

export interface MunicipalOfficial {
  id: string;
  name: string;
  designation: string;
  department_name?: string;
  ward_name?: string;
  ward_id?: string;
  official_email?: string;
  official_phone?: string;
  office_address?: string;
  office_hours: string | null;
  public_responsibilities?: string;
  photo_url?: string;
  is_elected: boolean;
  party_label?: string;
  term_info?: string;
  created_at: string;
}

export interface CitizenFeedback {
  id: string;
  citizen_id: string;
  citizen_name?: string;
  ward_id?: string;
  ward_name?: string;
  department_id?: string;
  category: string;
  rating: number;
  title: string;
  comment: string;
  official_response?: string;
  responded_by_name?: string;
  responded_at?: string;
  is_public: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  link_url?: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_id?: string;
  actor_name: string;
  actor_role: string;
  action: string;
  module: string;
  record_id?: string;
  previous_state_json?: string;
  new_state_json?: string;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

export interface AnalyticsSummary {
  total_complaints: number;
  resolved_complaints: number;
  in_progress_complaints: number;
  pending_complaints: number;
  /** null when there are no complaints */
  resolution_rate_pct: number | null;
  /** null when no complaint has a valid resolution timestamp */
  avg_resolution_hours: number | null;
  total_projects: number;
  completed_projects: number;
  active_projects: number;
  total_budget_allocated: number;
  total_budget_spent: number;
  /** Average of the stored Ward.health_score column (not computed from activity) */
  ward_health_score_avg: number | null;
  /** null when no citizen ratings exist */
  citizen_satisfaction_score: number | null;
  citizen_rating_count: number;
  resolution_time_sample_count: number;
  category_distribution: Record<string, number>;
  status_distribution: Record<string, number>;
  ward_performance: Array<{
    ward_id: string;
    ward_number: number;
    ward_name: string;
    health_score: number | null;
    total_complaints: number;
    resolved_complaints: number;
    /** null when the ward has no complaints */
    resolution_rate_pct: number | null;
  }>;
  monthly_trend: Array<{
    month: string;
    filed: number;
    resolved: number;
  }>;
}
