import {
  DEMO_BUSES,
  DEMO_NOTIFICATIONS,
  DEMO_REPORTS,
  DEMO_ROUTES,
  DEMO_STOPS,
} from '../../server/data/seedData';
import {
  detectSuspiciousReport,
  enrichBus,
  predictRouteDemand,
  processPrivacyPreservingCameraPayload,
  recommendBuses,
} from '../../server/services/intelligence';
import type {
  BusRecord,
  CommutePreference,
  NotificationRecord,
  ReportRecord,
  RouteRecord,
  SafeUser,
  StopRecord,
} from '../../server/types/domain';

// Client-only static-host fallback state (used ONLY when deployed on static hosts like GitHub Pages with no Express server).
const state: {
  stops: StopRecord[];
  routes: RouteRecord[];
  buses: BusRecord[];
  reports: ReportRecord[];
  notifications: NotificationRecord[];
  users: SafeUser[];
  activeUser: SafeUser | null;
} = {
  stops: structuredClone(DEMO_STOPS),
  routes: structuredClone(DEMO_ROUTES),
  buses: structuredClone(DEMO_BUSES),
  reports: structuredClone(DEMO_REPORTS),
  notifications: structuredClone(DEMO_NOTIFICATIONS),
  users: [
    {
      id: 'demo-passenger-1',
      name: 'Ananya Rao',
      email: 'ananya.commuter@nammabus.demo',
      role: 'passenger',
      status: 'active',
      assignedBusId: null,
      commutePreference: 'less_crowded',
      favoriteRouteIds: ['route-500d', 'route-335e'],
      createdAt: new Date(Date.now() - 86_400_000 * 14).toISOString(),
    },
    {
      id: 'demo-driver-1',
      name: 'Ramesh Gowda',
      email: 'ramesh.operator@nammabus.demo',
      role: 'driver',
      status: 'active',
      assignedBusId: 'bus-500d-1',
      commutePreference: 'balanced',
      favoriteRouteIds: [],
      createdAt: new Date(Date.now() - 86_400_000 * 30).toISOString(),
    },
  ],
  activeUser: null,
};

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function handleStaticFallback<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const url = new URL(path, 'http://static.local');
  const pathname = url.pathname;

  // Auth routes
  if (pathname === '/api/auth/bootstrap-status') {
    return {
      hasAdmin: state.users.some((u) => u.role === 'admin'),
      adminPasscodeConfigured: false,
      storage: {
        mode: 'demo-memory',
        detail: 'Static browser preview mode (deploy Express backend + MONGODB_URI for MongoDB Atlas persistence).',
      },
    } as T;
  }

  if (pathname === '/api/auth/demo-session' && method === 'POST') {
    const targetId = body.role === 'driver' ? 'demo-driver-1' : 'demo-passenger-1';
    const user = state.users.find((u) => u.id === targetId) ?? state.users[0];
    state.activeUser = user;
    return { token: `static-demo-${user.id}`, user, isDemoSession: true } as T;
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const user: SafeUser = {
      id: makeId('usr'),
      name: String(body.name || 'Commuter').trim(),
      email: String(body.email || '').trim().toLowerCase(),
      role: body.role === 'driver' ? 'driver' : 'passenger',
      status: 'active',
      assignedBusId: body.role === 'driver' ? state.buses[0]?.id ?? null : null,
      commutePreference: 'balanced',
      favoriteRouteIds: [],
      createdAt: new Date().toISOString(),
    };
    state.users.push(user);
    state.activeUser = user;
    return { token: `static-demo-${user.id}`, user } as T;
  }

  if (pathname === '/api/auth/bootstrap-admin' && method === 'POST') {
    const admin: SafeUser = {
      id: makeId('adm'),
      name: String(body.name || 'Administrator').trim(),
      email: String(body.email || 'admin@nammabus.demo').trim().toLowerCase(),
      role: 'admin',
      status: 'active',
      assignedBusId: null,
      commutePreference: 'balanced',
      favoriteRouteIds: [],
      createdAt: new Date().toISOString(),
    };
    state.users.push(admin);
    state.activeUser = admin;
    return { token: `static-demo-${admin.id}`, user: admin } as T;
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const existing = state.users.find((u) => u.email === email);
    if (!existing) {
      throw new Error(
        'Static GitHub Pages preview has no backend database. Use Demo Passenger, Demo Driver, Register, or Admin Setup.'
      );
    }
    state.activeUser = existing;
    return { token: `static-demo-${existing.id}`, user: existing } as T;
  }

  if (pathname === '/api/auth/profile' && method === 'PATCH') {
    if (!state.activeUser) throw new Error('Not signed in.');
    state.activeUser = { ...state.activeUser, ...body };
    state.users = state.users.map((u) => (u.id === state.activeUser!.id ? state.activeUser! : u));
    return { user: state.activeUser } as T;
  }

  // Transit routes
  if (pathname === '/api/transit/overview') {
    const enriched = state.buses.map((b) => enrichBus(b, state.routes, state.stops, state.reports));
    const avgOccupancyPct =
      enriched.length > 0
        ? Math.round(enriched.reduce((a, b) => a + b.crowd.occupancyPct, 0) / enriched.length)
        : 0;
    const avgReliabilityScore =
      enriched.length > 0
        ? Math.round(enriched.reduce((a, b) => a + b.crowd.reliabilityScore, 0) / enriched.length)
        : 0;
    return {
      isDemonstrationData: true,
      notice: 'Static demonstration dataset modeled on Bangalore BMTC corridors.',
      storage: {
        mode: 'demo-memory',
        detail: 'Static browser preview mode (configure Express + MONGODB_URI for MongoDB Atlas).',
      },
      metrics: {
        activeRoutes: state.routes.filter((r) => r.active).length,
        totalStops: state.stops.length,
        trackedDemoBuses: state.buses.filter((b) => b.status !== 'depot').length,
        delayedBuses: state.buses.filter((b) => b.status === 'delayed').length,
        avgOccupancyPct,
        avgReliabilityScore,
        recentReports: state.reports.length,
      },
    } as T;
  }

  if (pathname === '/api/transit/stops') {
    return { stops: state.stops, isDemonstrationData: true } as T;
  }

  if (pathname === '/api/transit/routes') {
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const stopMap = new Map(state.stops.map((s) => [s.id, s]));
    const filtered = state.routes.filter((r) => {
      if (!q) return true;
      const stopNames = r.stopIds.map((id) => stopMap.get(id)?.name.toLowerCase() ?? '').join(' ');
      return (
        r.routeNumber.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.corridor.toLowerCase().includes(q) ||
        stopNames.includes(q)
      );
    });
    const routes = filtered.map((route) => {
      const routeBuses = state.buses
        .filter((b) => b.routeId === route.id)
        .map((b) => enrichBus(b, state.routes, state.stops, state.reports));
      const avgCrowdPct =
        routeBuses.length > 0
          ? Math.round(routeBuses.reduce((a, b) => a + b.crowd.occupancyPct, 0) / routeBuses.length)
          : 0;
      const nextArrivalMin =
        routeBuses.length > 0
          ? Math.min(...routeBuses.map((b) => b.etaNextStopMin))
          : route.frequencyMin;
      return {
        ...route,
        stops: route.stopIds.map((id) => stopMap.get(id)).filter(Boolean),
        activeBusCount: routeBuses.length,
        avgCrowdPct,
        nextArrivalMin,
      };
    });
    return { routes, isDemonstrationData: true } as T;
  }

  if (pathname.startsWith('/api/transit/routes/')) {
    const id = decodeURIComponent(pathname.replace('/api/transit/routes/', ''));
    const route = state.routes.find((r) => r.id === id);
    if (!route) throw new Error('Route not found.');
    const stopMap = new Map(state.stops.map((s) => [s.id, s]));
    const stops = route.stopIds.map((sid) => stopMap.get(sid)).filter(Boolean);
    const buses = state.buses
      .filter((b) => b.routeId === route.id)
      .map((b) => enrichBus(b, [route], state.stops, state.reports));
    const recentReports = state.reports.filter((r) => r.routeId === route.id);
    const demandForecast = predictRouteDemand(route, recentReports);
    return { route, stops, buses, recentReports, demandForecast, isDemonstrationData: true } as T;
  }

  if (pathname === '/api/transit/buses') {
    const routeId = url.searchParams.get('routeId');
    const list = routeId ? state.buses.filter((b) => b.routeId === routeId) : state.buses;
    return {
      buses: list.map((b) => enrichBus(b, state.routes, state.stops, state.reports)),
      isDemonstrationData: true,
    } as T;
  }

  if (pathname === '/api/transit/simulate-step' && method === 'POST') {
    const stopMap = new Map(state.stops.map((s) => [s.id, s]));
    const routeMap = new Map(state.routes.map((r) => [r.id, r]));
    state.buses = state.buses.map((bus) => {
      if (bus.status === 'breakdown' || bus.status === 'depot') return bus;
      const route = routeMap.get(bus.routeId);
      if (!route || route.stopIds.length < 2) return bus;
      const nextIdx = (bus.currentStopIndex + 1) % route.stopIds.length;
      const target = stopMap.get(route.stopIds[nextIdx]);
      if (!target) return bus;
      const dLat = target.lat - bus.currentLat;
      const dLng = target.lng - bus.currentLng;
      const snap = Math.hypot(dLat, dLng) < 0.008;
      return {
        ...bus,
        currentLat: snap ? target.lat : Number((bus.currentLat + dLat * 0.45).toFixed(5)),
        currentLng: snap ? target.lng : Number((bus.currentLng + dLng * 0.45).toFixed(5)),
        currentStopIndex: snap ? nextIdx : bus.currentStopIndex,
        lastUpdatedAt: new Date().toISOString(),
      };
    });
    return {
      buses: state.buses.map((b) => enrichBus(b, state.routes, state.stops, state.reports)),
      message: 'Simulated demonstration fleet positions advanced along Bangalore corridors.',
    } as T;
  }

  if (pathname.startsWith('/api/transit/camera-sensor/') && method === 'POST') {
    const busId = decodeURIComponent(pathname.replace('/api/transit/camera-sensor/', ''));
    const bus = state.buses.find((b) => b.id === busId);
    if (!bus) throw new Error('Bus not found.');
    bus.cameraTelemetry = processPrivacyPreservingCameraPayload(
      bus.cameraTelemetry,
      Number(body.deltaBoarded ?? 0),
      Number(body.deltaAlighted ?? 0),
      bus.capacity
    );
    return { bus: enrichBus(bus, state.routes, state.stops, state.reports) } as T;
  }

  // Reports
  if (pathname === '/api/reports' && method === 'GET') {
    const busMap = new Map(state.buses.map((b) => [b.id, b]));
    const routeMap = new Map(state.routes.map((r) => [r.id, r]));
    return {
      reports: state.reports.map((r) => ({
        ...r,
        busFleetCode: busMap.get(r.busId)?.fleetCode ?? r.busId,
        routeNumber: routeMap.get(r.routeId)?.routeNumber ?? r.routeId,
      })),
      isDemonstrationData: true,
    } as T;
  }

  if (pathname === '/api/reports' && method === 'POST') {
    const bus = state.buses.find((b) => b.id === body.busId);
    if (!bus) throw new Error('Bus not found.');
    const anomaly = detectSuspiciousReport(body.reportType, bus, state.reports);
    const report: ReportRecord = {
      id: makeId('rep'),
      userId: state.activeUser?.id ?? 'demo-passenger-1',
      userName: state.activeUser?.name ?? 'Commuter',
      busId: bus.id,
      routeId: bus.routeId,
      reportType: body.reportType,
      description: String(body.description || 'Submitted via passenger console.'),
      status: anomaly.isSuspicious ? 'flagged_suspicious' : 'active',
      suspiciousReason: anomaly.reason,
      createdAt: new Date().toISOString(),
      isDemoData: true,
    };
    state.reports.unshift(report);
    return {
      report,
      flaggedSuspicious: anomaly.isSuspicious,
      updatedBus: enrichBus(bus, state.routes, state.stops, state.reports),
    } as T;
  }

  if (pathname.startsWith('/api/reports/') && pathname.endsWith('/status') && method === 'PATCH') {
    const id = decodeURIComponent(pathname.slice('/api/reports/'.length, -'/status'.length));
    const rep = state.reports.find((r) => r.id === id);
    if (!rep) throw new Error('Report not found.');
    rep.status = body.status;
    if (body.status === 'verified' || body.status === 'resolved') rep.suspiciousReason = null;
    return { report: rep } as T;
  }

  // Intelligence
  if (pathname === '/api/intelligence/recommendations') {
    const preference = (url.searchParams.get('preference') ?? 'balanced') as CommutePreference;
    const recommendations = recommendBuses({
      originStopId: url.searchParams.get('originStopId') || undefined,
      destinationStopId: url.searchParams.get('destinationStopId') || undefined,
      preference,
      buses: state.buses,
      routes: state.routes,
      stops: state.stops,
      reports: state.reports,
    });
    return { preference, recommendations, isDemonstrationData: true } as T;
  }

  if (pathname === '/api/intelligence/demand') {
    const routes = state.routes.map((route) => {
      const slots = predictRouteDemand(route, state.reports);
      const peakSlot = slots.reduce((m, s) =>
        s.predictedDemandIndex > m.predictedDemandIndex ? s : m
      );
      const avgDemandIndex = Math.round(
        slots.reduce((sum, s) => sum + s.predictedDemandIndex, 0) / slots.length
      );
      const dailyEstimatedRiders = slots.reduce((sum, s) => sum + s.estimatedPassengersPerHour, 0);
      return {
        routeId: route.id,
        routeNumber: route.routeNumber,
        routeName: route.name,
        corridor: route.corridor,
        peakHour: peakSlot.hourLabel,
        peakDemandIndex: peakSlot.predictedDemandIndex,
        avgDemandIndex,
        dailyEstimatedRiders,
        slots,
      };
    });
    return { routes, isDemonstrationData: true } as T;
  }

  if (pathname === '/api/intelligence/notifications') {
    const role = state.activeUser?.role ?? 'passenger';
    const uid = state.activeUser?.id ?? 'demo-passenger-1';
    return {
      notifications: state.notifications
        .filter((n) => n.targetRoles.includes(role))
        .map((n) => ({ ...n, isRead: n.readByUserIds.includes(uid) })),
    } as T;
  }

  if (pathname.startsWith('/api/intelligence/notifications/') && pathname.endsWith('/read')) {
    const id = decodeURIComponent(
      pathname.slice('/api/intelligence/notifications/'.length, -'/read'.length)
    );
    const notif = state.notifications.find((n) => n.id === id);
    if (notif && state.activeUser && !notif.readByUserIds.includes(state.activeUser.id)) {
      notif.readByUserIds.push(state.activeUser.id);
    }
    return { notification: notif } as T;
  }

  if (pathname.startsWith('/api/intelligence/ai/')) {
    throw new Error(
      'Gemini AI insights require the full-stack Node.js backend server with GEMINI_API_KEY configured (static GitHub Pages hosts frontend assets only).'
    );
  }

  // Driver
  if (pathname === '/api/driver/assignment') {
    const bus = state.buses.find((b) => b.id === state.activeUser?.assignedBusId) ?? state.buses[0];
    const route = state.routes.find((r) => r.id === bus.routeId) ?? null;
    const stopMap = new Map(state.stops.map((s) => [s.id, s]));
    return {
      bus: enrichBus(bus, state.routes, state.stops, state.reports),
      route,
      stops: route ? route.stopIds.map((id) => stopMap.get(id)).filter(Boolean) : [],
      recentReports: state.reports.filter((r) => r.busId === bus.id),
      availableBuses: state.buses.map((b) => ({
        id: b.id,
        fleetCode: b.fleetCode,
        registrationNumber: b.registrationNumber,
        routeId: b.routeId,
      })),
    } as T;
  }

  if (pathname === '/api/driver/trip-status' && method === 'PATCH') {
    const bus = state.buses.find((b) => b.id === body.busId) ?? state.buses[0];
    bus.status = body.status;
    bus.delayMinutes = body.status === 'in_service' ? 0 : Number(body.delayMinutes ?? 0);
    return {
      bus: enrichBus(bus, state.routes, state.stops, state.reports),
      message: 'Simulated trip status updated.',
    } as T;
  }

  if (pathname === '/api/driver/location' && method === 'POST') {
    const bus = state.buses.find((b) => b.id === body.busId) ?? state.buses[0];
    const route = state.routes.find((r) => r.id === bus.routeId)!;
    const idx = Number(body.stopIndex ?? 0) % route.stopIds.length;
    const stop = state.stops.find((s) => s.id === route.stopIds[idx]) ?? state.stops[0];
    bus.currentStopIndex = idx;
    bus.currentLat = stop.lat;
    bus.currentLng = stop.lng;
    bus.cameraTelemetry = processPrivacyPreservingCameraPayload(
      bus.cameraTelemetry,
      Number(body.deltaBoarded ?? 4),
      Number(body.deltaAlighted ?? 3),
      bus.capacity
    );
    return {
      bus: enrichBus(bus, state.routes, state.stops, state.reports),
      currentStop: stop,
      message: `Simulated location updated to ${stop.name}.`,
    } as T;
  }

  // Admin
  if (pathname === '/api/admin/stats') {
    const enriched = state.buses.map((b) => enrichBus(b, state.routes, state.stops, state.reports));
    return {
      storage: {
        mode: 'demo-memory',
        detail: 'Static browser preview mode (deploy Express + MONGODB_URI for MongoDB Atlas).',
      },
      totals: {
        users: state.users.length,
        passengers: state.users.filter((u) => u.role === 'passenger').length,
        drivers: state.users.filter((u) => u.role === 'driver').length,
        admins: state.users.filter((u) => u.role === 'admin').length,
        routes: state.routes.length,
        stops: state.stops.length,
        buses: state.buses.length,
        inServiceBuses: state.buses.filter((b) => b.status === 'in_service').length,
        delayedOrBreakdownBuses: state.buses.filter(
          (b) => b.status === 'delayed' || b.status === 'breakdown'
        ).length,
        totalReports: state.reports.length,
        flaggedSuspiciousReports: state.reports.filter((r) => r.status === 'flagged_suspicious')
          .length,
        verifiedReports: state.reports.filter((r) => r.status === 'verified').length,
      },
      crowdDistribution: {
        low: enriched.filter((b) => b.crowd.level === 'low').length,
        moderate: enriched.filter((b) => b.crowd.level === 'moderate').length,
        high: enriched.filter((b) => b.crowd.level === 'high').length,
        very_high: enriched.filter((b) => b.crowd.level === 'very_high').length,
      },
    } as T;
  }

  if (pathname === '/api/admin/users') {
    return { users: state.users } as T;
  }

  if (pathname === '/api/admin/buses' && method === 'POST') {
    const route = state.routes.find((r) => r.id === body.routeId) ?? state.routes[0];
    const origin = state.stops.find((s) => s.id === route.stopIds[0]) ?? state.stops[0];
    const bus: BusRecord = {
      id: makeId('bus'),
      registrationNumber: body.registrationNumber,
      fleetCode: body.fleetCode,
      routeId: route.id,
      busType: body.busType,
      capacity: Number(body.capacity ?? 54),
      currentLat: origin.lat,
      currentLng: origin.lng,
      currentStopIndex: 0,
      speedKmh: 24,
      status: 'in_service',
      delayMinutes: 0,
      baselineOccupancyPct: 35,
      driverName: body.driverName || 'Assigned Operator',
      cameraTelemetry: {
        sensorId: `CAM-EDGE-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        mode: 'privacy_preserving_edge_counter',
        facialRecognitionEnabled: false,
        piiStored: false,
        boardedCount: 16,
        alightedCount: 4,
        estimatedOnboard: 12,
        lastSyncedAt: new Date().toISOString(),
        isSimulated: true,
      },
      lastUpdatedAt: new Date().toISOString(),
      isDemoData: true,
    };
    state.buses.push(bus);
    return { bus } as T;
  }

  if (pathname.startsWith('/api/admin/buses/') && method === 'DELETE') {
    const id = decodeURIComponent(pathname.replace('/api/admin/buses/', ''));
    state.buses = state.buses.filter((b) => b.id !== id);
    return { deleted: true } as T;
  }

  if (pathname.startsWith('/api/admin/buses/') && method === 'PATCH') {
    const id = decodeURIComponent(pathname.replace('/api/admin/buses/', ''));
    const bus = state.buses.find((b) => b.id === id);
    if (bus) Object.assign(bus, body);
    return { bus } as T;
  }

  if (pathname === '/api/admin/stops' && method === 'POST') {
    const stop: StopRecord = {
      id: makeId('stop'),
      code: String(body.code).toUpperCase(),
      name: body.name,
      area: body.area,
      lat: Number(body.lat),
      lng: Number(body.lng),
      shelterType: body.shelterType,
      isDemoData: true,
    };
    state.stops.push(stop);
    return { stop } as T;
  }

  if (pathname.startsWith('/api/admin/stops/') && method === 'DELETE') {
    const id = decodeURIComponent(pathname.replace('/api/admin/stops/', ''));
    state.stops = state.stops.filter((s) => s.id !== id);
    return { deleted: true } as T;
  }

  if (pathname === '/api/admin/routes' && method === 'POST') {
    const stopMap = new Map(state.stops.map((s) => [s.id, s]));
    const stopIds: string[] = body.stopIds ?? [];
    const route: RouteRecord = {
      id: makeId('route'),
      routeNumber: body.routeNumber,
      name: body.name,
      origin: stopMap.get(stopIds[0])?.name ?? 'Origin',
      destination: stopMap.get(stopIds[stopIds.length - 1])?.name ?? 'Destination',
      stopIds,
      distanceKm: Number(body.distanceKm ?? 18),
      estimatedDurationMin: Number(body.estimatedDurationMin ?? 45),
      frequencyMin: Number(body.frequencyMin ?? 10),
      fareRangeInr: body.fareRangeInr || '₹15 – ₹45',
      corridor: body.corridor,
      active: true,
      isDemoData: true,
    };
    state.routes.push(route);
    return { route } as T;
  }

  if (pathname.startsWith('/api/admin/routes/') && method === 'DELETE') {
    const id = decodeURIComponent(pathname.replace('/api/admin/routes/', ''));
    state.routes = state.routes.filter((r) => r.id !== id);
    return { deleted: true } as T;
  }

  if (pathname.startsWith('/api/admin/routes/') && method === 'PATCH') {
    const id = decodeURIComponent(pathname.replace('/api/admin/routes/', ''));
    const route = state.routes.find((r) => r.id === id);
    if (route) Object.assign(route, body);
    return { route } as T;
  }

  if (pathname.startsWith('/api/admin/users/') && method === 'PATCH') {
    const id = decodeURIComponent(pathname.replace('/api/admin/users/', ''));
    const user = state.users.find((u) => u.id === id);
    if (user) Object.assign(user, body);
    return { user } as T;
  }

  throw new Error(`Endpoint ${pathname} is unavailable in static preview mode.`);
}
