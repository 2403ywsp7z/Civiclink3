import {
  User, Ward, Department, Complaint, ComplaintEvidence, DevelopmentReel,
  ReelComment, Announcement, CleaningSchedule, EmergencyService,
  MunicipalOfficial, CitizenFeedback, NotificationItem, AuditLogItem,
  AnalyticsSummary, WardBoundaryCollection, IntegrationStatus
} from '../types';

const API_BASE_URL = '/api/v1';

interface ApiResult<T> {
  data: T;
  /** X-Total-Count from paginated endpoints, else null. */
  total: number | null;
}

/** A page of results plus the total number of matching rows. */
export interface Paged<T> {
  items: T[];
  total: number;
}

export const isAbortError = (err: unknown): boolean =>
  err instanceof DOMException && err.name === 'AbortError';

/** Reject with AbortError when `signal` aborts, without cancelling the shared promise. */
function abortable<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (v) => { signal.removeEventListener('abort', onAbort); resolve(v); },
      (e) => { signal.removeEventListener('abort', onAbort); reject(e); },
    );
  });
}

/** Fired when a signed-in request fails authentication and the refresh token cannot renew it. */
export const SESSION_EXPIRED_EVENT = 'civiclink:session-expired';

/** Error with the HTTP status (0 = network failure) so callers can tell causes apart. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * FastAPI returns `detail` as a string for HTTPException and as a list of
 * {loc, msg} objects for validation (422) errors. Turn either into readable text.
 */
function formatErrorDetail(detail: unknown): string | null {
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const parts = detail.map((d) => {
      if (!d || typeof d !== 'object') return String(d);
      const { loc, msg } = d as { loc?: unknown[]; msg?: string };
      const field = Array.isArray(loc) ? loc.filter((p) => p !== 'body').join('.') : '';
      return field ? `${field}: ${msg ?? 'invalid'}` : msg ?? 'Invalid input';
    });
    return parts.join('; ') || null;
  }
  return null;
}

class ApiClient {
  private getAccessToken(): string | null {
    return localStorage.getItem('civiclink_access_token');
  }

  private getRefreshToken(): string | null {
    return localStorage.getItem('civiclink_refresh_token');
  }

  public setTokens(accessToken: string, refreshToken: string) {
    localStorage.setItem('civiclink_access_token', accessToken);
    localStorage.setItem('civiclink_refresh_token', refreshToken);
  }

  public clearTokens() {
    localStorage.removeItem('civiclink_access_token');
    localStorage.removeItem('civiclink_refresh_token');
    localStorage.removeItem('civiclink_user');
  }

  /**
   * Bound to an AbortSignal: `api.withSignal(ctrl.signal).getWards()` makes
   * every call on the returned client abortable, without changing method
   * signatures. Aborted calls reject with an AbortError (see isAbortError).
   */
  constructor(private readonly signal?: AbortSignal) {}

  withSignal(signal: AbortSignal): ApiClient {
    return new ApiClient(signal);
  }

  /** Identical GETs in flight (same URL and token) share one network request. */
  private static inflight = new Map<string, Promise<ApiResult<unknown>>>();

  private request<T>(
    endpoint: string,
    options: RequestInit = {},
    opts: { ignoreSessionExpiry?: boolean } = {},
  ): Promise<T> {
    return this.send<T>(endpoint, options, opts).then((r) => r.data);
  }

  private send<T>(
    endpoint: string,
    options: RequestInit = {},
    opts: { ignoreSessionExpiry?: boolean } = {},
  ): Promise<ApiResult<T>> {
    const signal = options.signal ?? this.signal;
    const method = (options.method ?? 'GET').toUpperCase();
    if (method !== 'GET' || options.body) {
      return this.execute<T>(endpoint, { ...options, signal }, opts);
    }
    const key = `${this.getAccessToken() ?? ''}|${endpoint}`;
    let shared = ApiClient.inflight.get(key) as Promise<ApiResult<T>> | undefined;
    if (!shared) {
      // The shared request is not tied to any one caller's signal.
      shared = this.execute<T>(endpoint, { ...options, signal: undefined }, opts)
        .finally(() => ApiClient.inflight.delete(key));
      ApiClient.inflight.set(key, shared);
    }
    return abortable(shared, signal);
  }

  private async execute<T>(
    endpoint: string,
    options: RequestInit = {},
    opts: { ignoreSessionExpiry?: boolean } = {},
  ): Promise<ApiResult<T>> {
    const token = this.getAccessToken();
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const url = `${API_BASE_URL}${endpoint}`;
    const send = async () => {
      try {
        return await fetch(url, { ...options, headers });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
      }
    };
    let response = await send();

    // 401 on an authenticated request: try the refresh token once.
    if (response.status === 401 && token) {
      const refreshed = this.getRefreshToken() ? await this.tryRefreshToken() : false;
      if (refreshed) {
        headers['Authorization'] = `Bearer ${this.getAccessToken()}`;
        response = await send();
      }
      if (response.status === 401) {
        this.clearTokens();
        if (!opts.ignoreSessionExpiry) window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
        throw new ApiError(401, 'Your session has expired. Please sign in again.');
      }
    }

    if (!response.ok) {
      let detail: string | null = null;
      try {
        const errorData = await response.json();
        detail = formatErrorDetail(errorData.detail) || errorData.message || null;
      } catch {
        /* non-JSON body */
      }
      if (!detail) {
        detail = response.status >= 500
          ? `The server had a problem (error ${response.status}). Please try again later.`
          : `Request failed (error ${response.status}).`;
      }
      throw new ApiError(response.status, detail);
    }

    const totalHeader = response.headers.get('X-Total-Count');
    const total = totalHeader === null ? null : Number(totalHeader);
    if (response.status === 204) {
      return { data: {} as T, total };
    }
    return { data: (await response.json()) as T, total };
  }

  /** One page of a paginated list endpoint (body is a list, total in X-Total-Count). */
  async getPage<T>(endpoint: string, page: { limit: number; offset: number }, params: Record<string, string | undefined> = {}): Promise<Paged<T>> {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v) search.append(k, v); });
    search.set('limit', String(page.limit));
    search.set('offset', String(page.offset));
    const res = await this.send<T[]>(`${endpoint}?${search.toString()}`);
    return { items: res.data, total: res.total ?? res.data.length };
  }

  private static refreshing: Promise<boolean> | null = null;

  /** Concurrent 401s share one refresh request. */
  private tryRefreshToken(): Promise<boolean> {
    if (!ApiClient.refreshing) {
      ApiClient.refreshing = this.doRefresh().finally(() => { ApiClient.refreshing = null; });
    }
    return ApiClient.refreshing;
  }

  private async doRefresh(): Promise<boolean> {
    try {
      const refreshToken = this.getRefreshToken();
      if (!refreshToken) return false;

      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (!res.ok) {
        this.clearTokens();
        return false;
      }

      const data = await res.json();
      this.setTokens(data.access_token, data.refresh_token);
      return true;
    } catch (err) {
      this.clearTokens();
      return false;
    }
  }

  // --- Auth APIs ---
  async login(credentials: { email: string; password: string }): Promise<{ access_token: string; refresh_token: string; user: User }> {
    const data = await this.request<{ access_token: string; refresh_token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    this.setTokens(data.access_token, data.refresh_token);
    localStorage.setItem('civiclink_user', JSON.stringify(data.user));
    return data;
  }

  async register(data: { full_name: string; email: string; phone?: string; password: string; confirm_password: string; ward_id?: string }): Promise<{ access_token: string; refresh_token: string; user: User }> {
    const res = await this.request<{ access_token: string; refresh_token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    this.setTokens(res.access_token, res.refresh_token);
    localStorage.setItem('civiclink_user', JSON.stringify(res.user));
    return res;
  }

  async getCurrentUser(): Promise<User> {
    return this.request<User>('/auth/me');
  }

  /** PATCH /users/{id}: a user may update their own full_name and phone. */
  async updateProfile(id: string, data: { full_name?: string; phone?: string }): Promise<User> {
    return this.request<User>(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  /** Requires the current password. Does not end other sessions (the backend has no token revocation). */
  async changePassword(oldPassword: string, newPassword: string): Promise<{ message: string }> {
    return this.request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ old_password: oldPassword, new_password: newPassword }),
    });
  }

  async logout(): Promise<void> {
    try {
      await this.request('/auth/logout', { method: 'POST' }, { ignoreSessionExpiry: true });
    } finally {
      this.clearTokens();
    }
  }

  // --- Wards & Departments ---
  /** Reference lists change rarely: cached for 5 minutes per session. */
  private static refCache = new Map<string, { at: number; data: unknown }>();

  private cachedGet<T>(endpoint: string): Promise<T> {
    const hit = ApiClient.refCache.get(endpoint);
    if (hit && Date.now() - hit.at < 5 * 60_000) return abortable(Promise.resolve(hit.data as T), this.signal);
    return this.request<T>(endpoint).then((data) => {
      ApiClient.refCache.set(endpoint, { at: Date.now(), data });
      return data;
    });
  }

  async getWards(): Promise<Ward[]> {
    return this.cachedGet<Ward[]>('/wards');
  }

  async getWardBoundaries(): Promise<WardBoundaryCollection> {
    return this.request<WardBoundaryCollection>('/wards/geojson');
  }

  async getIntegrations(): Promise<IntegrationStatus> {
    return this.request<IntegrationStatus>('/system/integrations');
  }

  async getDepartments(): Promise<Department[]> {
    return this.cachedGet<Department[]>('/departments');
  }

  // --- Evidence Upload ---
  async uploadEvidence(
    file: File | Blob,
    source: 'CAMERA_CAPTURE' | 'UPLOADED_FILE',
    lat?: number,
    lon?: number,
    capturedAt?: string,
    subfolder: 'evidence' | 'reels' | 'thumbnails' = 'evidence'
  ): Promise<ComplaintEvidence> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('source', source);
    formData.append('subfolder', subfolder);
    if (lat !== undefined) formData.append('latitude', lat.toString());
    if (lon !== undefined) formData.append('longitude', lon.toString());
    if (capturedAt) formData.append('captured_at', capturedAt);

    return this.request<ComplaintEvidence>('/evidence/upload', {
      method: 'POST',
      body: formData,
    });
  }

  // --- Complaints ---
  async getComplaints(params: {
    status?: string;
    category?: string;
    ward_id?: string;
    department_id?: string;
    scope?: string;
    search?: string;
  } = {}): Promise<Complaint[]> {
    const searchParams = new URLSearchParams();
    if (params.status) searchParams.append('status_filter', params.status);
    if (params.category) searchParams.append('category_filter', params.category);
    if (params.ward_id) searchParams.append('ward_id', params.ward_id);
    if (params.department_id) searchParams.append('department_id', params.department_id);
    if (params.scope) searchParams.append('scope', params.scope);
    if (params.search) searchParams.append('search', params.search);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<Complaint[]>(`/complaints${query}`);
  }

  async getNearbyComplaints(lat: number, lon: number, radiusKm: number = 5): Promise<Complaint[]> {
    return this.request<Complaint[]>(`/complaints/nearby/geo?lat=${lat}&lon=${lon}&radius_km=${radiusKm}`);
  }

  async getComplaint(id: string): Promise<Complaint> {
    return this.request<Complaint>(`/complaints/${id}`);
  }

  async createComplaint(data: {
    title: string;
    description: string;
    category: string;
    ward_id: string;
    department_id?: string;
    /** omit both for a manually entered address */
    latitude?: number;
    longitude?: number;
    location_source?: 'GPS' | 'MANUAL';
    address?: string;
    landmark?: string;
    priority?: string;
    evidence_items?: any[];
  }): Promise<Complaint> {
    return this.request<Complaint>('/complaints', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateComplaintStatus(id: string, update: {
    status: string;
    remarks?: string;
    assigned_officer_id?: string;
    assigned_engineer_id?: string;
    resolution_notes?: string;
    resolution_evidence_url?: string;
  }): Promise<Complaint> {
    return this.request<Complaint>(`/complaints/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(update),
    });
  }

  async rateComplaint(id: string, data: { rating: number; feedback?: string; close_complaint?: boolean }): Promise<Complaint> {
    return this.request<Complaint>(`/complaints/${id}/rating`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async addComplaintComment(id: string, data: { comment: string; is_internal?: boolean }): Promise<any> {
    return this.request<any>(`/complaints/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Projects ---
  async getProjects(params: { ward_id?: string; department_id?: string; status?: string; search?: string } = {}): Promise<any[]> {
    const searchParams = new URLSearchParams();
    if (params.ward_id) searchParams.append('ward_id', params.ward_id);
    if (params.department_id) searchParams.append('department_id', params.department_id);
    if (params.status) searchParams.append('status_filter', params.status);
    if (params.search) searchParams.append('search', params.search);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<any[]>(`/projects${query}`);
  }

  async getPublicProjects(): Promise<any[]> {
    return this.request<any[]>('/projects/public');
  }

  async getProject(id: string): Promise<any> {
    return this.request<any>(`/projects/${id}`);
  }

  async createProject(data: any): Promise<any> {
    return this.request<any>('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProject(id: string, data: any): Promise<any> {
    return this.request<any>(`/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async addProjectUpdate(id: string, data: { title: string; summary: string; progress_pct_reported?: number; evidence_media_urls?: string }): Promise<any> {
    return this.request<any>(`/projects/${id}/updates`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Reels ---
  async getReels(params: { ward_id?: string; project_id?: string; sort_by?: string } = {}): Promise<DevelopmentReel[]> {
    const searchParams = new URLSearchParams();
    if (params.ward_id) searchParams.append('ward_id', params.ward_id);
    if (params.project_id) searchParams.append('project_id', params.project_id);
    if (params.sort_by) searchParams.append('sort_by', params.sort_by);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<DevelopmentReel[]>(`/reels${query}`);
  }

  async createReel(data: { title: string; description?: string; video_url: string; thumbnail_url?: string; duration_seconds?: number | null; ward_id: string; project_id?: string; category: string }): Promise<DevelopmentReel> {
    return this.request<DevelopmentReel>('/reels', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async toggleLikeReel(id: string): Promise<{ likes_count: number; is_liked: boolean }> {
    return this.request<{ likes_count: number; is_liked: boolean }>(`/reels/${id}/like`, { method: 'POST' });
  }

  async getReelComments(id: string): Promise<ReelComment[]> {
    return this.request<ReelComment[]>(`/reels/${id}/comments`);
  }

  async addReelComment(id: string, comment: string): Promise<ReelComment> {
    return this.request<ReelComment>(`/reels/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ comment }),
    });
  }

  async recordReelView(id: string): Promise<void> {
    await this.request(`/reels/${id}/view`, { method: 'POST' });
  }

  async deleteReel(id: string): Promise<void> {
    await this.request(`/reels/${id}`, { method: 'DELETE' });
  }

  // --- Announcements ---
  async getAnnouncements(ward_id?: string): Promise<Announcement[]> {
    const query = ward_id ? `?ward_id=${ward_id}` : '';
    return this.request<Announcement[]>(`/announcements${query}`);
  }

  async createAnnouncement(data: { title: string; content: string; ward_id?: string; priority?: string }): Promise<Announcement> {
    return this.request<Announcement>('/announcements', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Cleaning ---
  async getCleaningSchedules(ward_id?: string): Promise<CleaningSchedule[]> {
    const query = ward_id ? `?ward_id=${ward_id}` : '';
    return this.request<CleaningSchedule[]>(`/cleaning${query}`);
  }

  async createCleaningSchedule(data: any): Promise<CleaningSchedule> {
    return this.request<CleaningSchedule>('/cleaning', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Emergency Services ---
  async getEmergencyServices(ward_id?: string): Promise<EmergencyService[]> {
    const query = ward_id ? `?ward_id=${ward_id}` : '';
    return this.request<EmergencyService[]>(`/emergency${query}`);
  }

  // --- Municipal Directory ---
  async getMunicipalOfficials(ward_id?: string): Promise<MunicipalOfficial[]> {
    const query = ward_id ? `?ward_id=${ward_id}` : '';
    return this.request<MunicipalOfficial[]>(`/municipal-officials${query}`);
  }

  // --- Feedback ---
  async getFeedback(ward_id?: string): Promise<CitizenFeedback[]> {
    const query = ward_id ? `?ward_id=${ward_id}` : '';
    return this.request<CitizenFeedback[]>(`/feedback${query}`);
  }

  async submitFeedback(data: { title: string; comment: string; rating: number; ward_id?: string; category?: string }): Promise<CitizenFeedback> {
    return this.request<CitizenFeedback>('/feedback', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async respondToFeedback(id: string, response: string): Promise<CitizenFeedback> {
    return this.request<CitizenFeedback>(`/feedback/${id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ official_response: response }),
    });
  }

  // --- Analytics ---
  async getAnalytics(ward_id?: string): Promise<AnalyticsSummary> {
    const query = ward_id ? `?ward_id=${ward_id}` : '';
    return this.request<AnalyticsSummary>(`/analytics/summary${query}`);
  }

  // --- Notifications ---
  async getNotifications(): Promise<NotificationItem[]> {
    return this.request<NotificationItem[]>('/notifications');
  }

  async markNotificationRead(id: string): Promise<void> {
    await this.request(`/notifications/${id}/read`, { method: 'PATCH' });
  }

  async markAllNotificationsRead(): Promise<void> {
    await this.request('/notifications/mark-all-read', { method: 'POST' });
  }

  // --- Admin ---
  async getUsers(params: { role?: string; ward_id?: string; search?: string } = {}): Promise<User[]> {
    const searchParams = new URLSearchParams();
    if (params.role) searchParams.append('role', params.role);
    if (params.ward_id) searchParams.append('ward_id', params.ward_id);
    if (params.search) searchParams.append('search', params.search);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<User[]>(`/users${query}`);
  }

  async updateUserRole(id: string, data: { role: string; ward_id?: string; department_id?: string; designation?: string; organization_name?: string }): Promise<User> {
    return this.request<User>(`/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async getRoleMatrix(): Promise<any> {
    return this.request<any>('/roles/matrix');
  }

  async updateRoleMatrix(rules: any[]): Promise<any> {
    return this.request<any>('/roles/matrix', {
      method: 'POST',
      body: JSON.stringify({ rules }),
    });
  }

  async getAuditLogs(params: { module?: string; action?: string; actor_role?: string } = {}): Promise<AuditLogItem[]> {
    const searchParams = new URLSearchParams();
    if (params.module) searchParams.append('module', params.module);
    if (params.action) searchParams.append('action', params.action);
    if (params.actor_role) searchParams.append('actor_role', params.actor_role);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<AuditLogItem[]>(`/audit-logs${query}`);
  }

  // --- Pothole & Duplicate Detection ---
  async checkDuplicateComplaint(
    lat: number,
    lon: number,
    category: string,
    radius_km: number = 0.15,
  ): Promise<{
    is_duplicate: boolean;
    nearby_count: number;
    nearest_complaint: { tracking_number: string; status: string; title: string } | null;
    message: string;
  }> {
    const params = new URLSearchParams({
      lat: lat.toString(),
      lon: lon.toString(),
      category,
      radius_km: radius_km.toString(),
    });
    return this.request(`/complaints/check-duplicate?${params.toString()}`);
  }

  async getPotholeAnalytics(ward_id?: string): Promise<any> {
    const params = ward_id ? `?ward_id=${ward_id}` : '';
    return this.request(`/analytics/potholes${params}`);
  }
}

export const api = new ApiClient();
