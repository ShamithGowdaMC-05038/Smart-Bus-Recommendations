import type {
  AdminBriefing,
  BusStatus,
  BusType,
  CommuteAdvice,
  CommutePreference,
  DemandSlot,
  EnrichedBus,
  NotificationItem,
  RecommendationItem,
  ReportRecord,
  ReportStatus,
  ReportType,
  RouteDemandSummary,
  RouteSummary,
  SafeUser,
  StopRecord,
  UserRole,
} from '../types/transit';

import { handleStaticFallback } from './staticFallback';

// Optional external Express backend URL (e.g., when frontend is on GitHub Pages and API is on Render/Railway).
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');

// Auth bearer token is kept strictly in memory (never written to localStorage/sessionStorage).
let authToken: string | null = null;
let staticModeDetected =
  !API_BASE_URL &&
  typeof window !== 'undefined' &&
  window.location.hostname.endsWith('.github.io');

export function setApiAuthToken(token: string | null): void {
  authToken = token;
}

export function getApiAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (staticModeDetected) {
    return handleStaticFallback<T>(path, options);
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const targetUrl = API_BASE_URL ? `${API_BASE_URL}${path}` : path;

  let response: Response;
  try {
    response = await fetch(targetUrl, {
      ...options,
      headers,
    });
  } catch {
    staticModeDetected = true;
    return handleStaticFallback<T>(path, options);
  }

  const contentType = response.headers.get('content-type') ?? '';
  // Static hosts like GitHub Pages return HTML 404 pages for /api/* routes.
  if (!contentType.includes('application/json')) {
    staticModeDetected = true;
    return handleStaticFallback<T>(path, options);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const msg =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new ApiError(msg, response.status);
  }

  return payload as T;
}

export const api = {
  // Auth
  getBootstrapStatus: () =>
    request<{
      hasAdmin: boolean;
      adminPasscodeConfigured: boolean;
      storage: { mode: 'mongodb' | 'demo-memory'; detail: string };
    }>('/api/auth/bootstrap-status'),

  register: (body: { name: string; email: string; password: string; role: 'passenger' | 'driver' }) =>
    request<{ token: string; user: SafeUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: SafeUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  bootstrapAdmin: (body: { name: string; email: string; password: string; passcode?: string }) =>
    request<{ token: string; user: SafeUser }>('/api/auth/bootstrap-admin', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  startDemoSession: (role: 'passenger' | 'driver') =>
    request<{ token: string; user: SafeUser; isDemoSession: boolean }>('/api/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  getMe: () => request<{ user: SafeUser }>('/api/auth/me'),

  updateProfile: (patch: {
    name?: string;
    commutePreference?: CommutePreference;
    favoriteRouteIds?: string[];
  }) =>
    request<{ user: SafeUser }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  // Transit
  getOverview: () =>
    request<{
      isDemonstrationData: boolean;
      notice: string;
      storage: { mode: 'mongodb' | 'demo-memory'; detail: string };
      metrics: {
        activeRoutes: number;
        totalStops: number;
        trackedDemoBuses: number;
        delayedBuses: number;
        avgOccupancyPct: number;
        avgReliabilityScore: number;
        recentReports: number;
      };
    }>('/api/transit/overview'),

  getStops: () => request<{ stops: StopRecord[]; isDemonstrationData: boolean }>('/api/transit/stops'),

  getRoutes: (q?: string) =>
    request<{ routes: RouteSummary[]; isDemonstrationData: boolean }>(
      `/api/transit/routes${q ? `?q=${encodeURIComponent(q)}` : ''}`
    ),

  getRouteDetail: (id: string) =>
    request<{
      route: RouteSummary;
      stops: StopRecord[];
      buses: EnrichedBus[];
      recentReports: ReportRecord[];
      demandForecast: DemandSlot[];
      isDemonstrationData: boolean;
    }>(`/api/transit/routes/${encodeURIComponent(id)}`),

  getBuses: (routeId?: string) =>
    request<{ buses: EnrichedBus[]; isDemonstrationData: boolean }>(
      `/api/transit/buses${routeId ? `?routeId=${encodeURIComponent(routeId)}` : ''}`
    ),

  simulateFleetStep: () =>
    request<{ buses: EnrichedBus[]; message: string }>('/api/transit/simulate-step', {
      method: 'POST',
    }),

  sendCameraTelemetry: (busId: string, deltaBoarded: number, deltaAlighted: number) =>
    request<{ bus: EnrichedBus }>(`/api/transit/camera-sensor/${encodeURIComponent(busId)}`, {
      method: 'POST',
      body: JSON.stringify({ deltaBoarded, deltaAlighted }),
    }),

  // Reports
  getReports: (filters?: { busId?: string; routeId?: string; status?: string }) => {
    const params = new URLSearchParams();
    if (filters?.busId) params.set('busId', filters.busId);
    if (filters?.routeId) params.set('routeId', filters.routeId);
    if (filters?.status) params.set('status', filters.status);
    const qs = params.toString();
    return request<{ reports: ReportRecord[]; isDemonstrationData: boolean }>(
      `/api/reports${qs ? `?${qs}` : ''}`
    );
  },

  submitReport: (body: { busId: string; reportType: ReportType; description: string }) =>
    request<{ report: ReportRecord; flaggedSuspicious: boolean; updatedBus: EnrichedBus }>(
      '/api/reports',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  updateReportStatus: (id: string, status: ReportStatus, suspiciousReason?: string) =>
    request<{ report: ReportRecord }>(`/api/reports/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, suspiciousReason }),
    }),

  // Intelligence & AI
  getRecommendations: (params: {
    originStopId?: string;
    destinationStopId?: string;
    preference: CommutePreference;
  }) => {
    const qs = new URLSearchParams({ preference: params.preference });
    if (params.originStopId) qs.set('originStopId', params.originStopId);
    if (params.destinationStopId) qs.set('destinationStopId', params.destinationStopId);
    return request<{
      preference: CommutePreference;
      recommendations: RecommendationItem[];
      isDemonstrationData: boolean;
    }>(`/api/intelligence/recommendations?${qs.toString()}`);
  },

  getDemandAnalytics: () =>
    request<{ routes: RouteDemandSummary[]; isDemonstrationData: boolean }>(
      '/api/intelligence/demand'
    ),

  getNotifications: () =>
    request<{ notifications: NotificationItem[] }>('/api/intelligence/notifications'),

  markNotificationRead: (id: string) =>
    request<{ notification: NotificationItem }>(
      `/api/intelligence/notifications/${encodeURIComponent(id)}/read`,
      { method: 'POST' }
    ),

  askCommuteAdvisor: (question: string) =>
    request<{ advice: CommuteAdvice; model: string }>('/api/intelligence/ai/commute-advice', {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  getAdminBriefing: () =>
    request<{ briefing: AdminBriefing; model: string }>('/api/intelligence/ai/admin-briefing', {
      method: 'POST',
    }),

  // Driver
  getDriverAssignment: () =>
    request<{
      bus: EnrichedBus;
      route: RouteSummary | null;
      stops: StopRecord[];
      recentReports: ReportRecord[];
      availableBuses: Array<{
        id: string;
        fleetCode: string;
        registrationNumber: string;
        routeId: string;
      }>;
    }>('/api/driver/assignment'),

  updateDriverTripStatus: (body: {
    busId?: string;
    status: BusStatus;
    delayMinutes: number;
    note?: string;
  }) =>
    request<{ bus: EnrichedBus; message: string }>('/api/driver/trip-status', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  updateDriverLocation: (body: {
    busId?: string;
    stopIndex?: number;
    deltaBoarded?: number;
    deltaAlighted?: number;
  }) =>
    request<{ bus: EnrichedBus; currentStop: StopRecord; message: string }>('/api/driver/location', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Admin
  getAdminStats: () =>
    request<{
      storage: { mode: 'mongodb' | 'demo-memory'; detail: string };
      totals: {
        users: number;
        passengers: number;
        drivers: number;
        admins: number;
        routes: number;
        stops: number;
        buses: number;
        inServiceBuses: number;
        delayedOrBreakdownBuses: number;
        totalReports: number;
        flaggedSuspiciousReports: number;
        verifiedReports: number;
      };
      crowdDistribution: { low: number; moderate: number; high: number; very_high: number };
    }>('/api/admin/stats'),

  createBus: (body: {
    registrationNumber: string;
    fleetCode: string;
    routeId: string;
    busType: BusType;
    capacity: number;
    driverName: string;
  }) =>
    request<{ bus: EnrichedBus }>('/api/admin/buses', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateBus: (id: string, body: Partial<{ status: BusStatus; routeId: string; driverName: string; delayMinutes: number }>) =>
    request<{ bus: EnrichedBus }>(`/api/admin/buses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteBus: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/buses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createRoute: (body: {
    routeNumber: string;
    name: string;
    corridor: string;
    fareRangeInr: string;
    stopIds: string[];
    distanceKm: number;
    estimatedDurationMin: number;
    frequencyMin: number;
  }) =>
    request<{ route: RouteSummary }>('/api/admin/routes', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateRoute: (id: string, body: { active?: boolean; frequencyMin?: number }) =>
    request<{ route: RouteSummary }>(`/api/admin/routes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteRoute: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/routes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createStop: (body: {
    code: string;
    name: string;
    area: string;
    lat: number;
    lng: number;
    shelterType: 'TTMC Hub' | 'Smart Shelter' | 'Standard Stop';
  }) =>
    request<{ stop: StopRecord }>('/api/admin/stops', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteStop: (id: string) =>
    request<{ deleted: boolean }>(`/api/admin/stops/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getUsers: () => request<{ users: SafeUser[] }>('/api/admin/users'),

  updateUser: (
    id: string,
    body: { status?: 'active' | 'suspended'; role?: UserRole; assignedBusId?: string | null }
  ) =>
    request<{ user: SafeUser }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};
