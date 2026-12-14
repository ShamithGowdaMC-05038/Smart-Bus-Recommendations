import crypto from 'node:crypto';
import { Router } from 'express';
import { dataStore } from '../services/dataStore';
import { getStorageStatus } from '../config/db';
import { enrichBus } from '../services/intelligence';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth';
import {
  asEnumValue,
  asFiniteNumber,
  asNonEmptyString,
  asStringArray,
} from '../middleware/validate';
import type { BusRecord, BusStatus, BusType, RouteRecord, StopRecord, UserRole } from '../types/domain';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/stats', async (_req, res) => {
  const [users, routes, stops, buses, reports] = await Promise.all([
    dataStore.listUsers(),
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listBuses(),
    dataStore.listReports(),
  ]);

  const enrichedBuses = buses.map((b) => enrichBus(b, routes, stops, reports));
  const crowdDistribution = {
    low: enrichedBuses.filter((b) => b.crowd.level === 'low').length,
    moderate: enrichedBuses.filter((b) => b.crowd.level === 'moderate').length,
    high: enrichedBuses.filter((b) => b.crowd.level === 'high').length,
    very_high: enrichedBuses.filter((b) => b.crowd.level === 'very_high').length,
  };

  res.json({
    storage: getStorageStatus(),
    totals: {
      users: users.length,
      passengers: users.filter((u) => u.role === 'passenger').length,
      drivers: users.filter((u) => u.role === 'driver').length,
      admins: users.filter((u) => u.role === 'admin').length,
      routes: routes.length,
      stops: stops.length,
      buses: buses.length,
      inServiceBuses: buses.filter((b) => b.status === 'in_service').length,
      delayedOrBreakdownBuses: buses.filter((b) => b.status === 'delayed' || b.status === 'breakdown').length,
      totalReports: reports.length,
      flaggedSuspiciousReports: reports.filter((r) => r.status === 'flagged_suspicious').length,
      verifiedReports: reports.filter((r) => r.status === 'verified').length,
    },
    crowdDistribution,
    isDemonstrationData: true,
  });
});

// ---- BUS CRUD ----
router.post('/buses', async (req, res) => {
  const registrationNumber = asNonEmptyString(req.body?.registrationNumber, 30);
  const fleetCode = asNonEmptyString(req.body?.fleetCode, 30);
  const routeId = asNonEmptyString(req.body?.routeId, 60);
  const busType = asEnumValue<BusType>(req.body?.busType, [
    'Vayu Vajra AC',
    'Vajra AC',
    'Electric Non-AC',
    'Ordinary',
  ]);
  const capacity = asFiniteNumber(req.body?.capacity ?? 54, 20, 110);
  const driverName = asNonEmptyString(req.body?.driverName ?? 'Assigned Operator', 80);

  if (!registrationNumber || !fleetCode || !routeId || !busType || capacity === null || !driverName) {
    res.status(400).json({ error: 'All bus fields (registration, fleet code, route, type, capacity) are required.' });
    return;
  }

  const route = await dataStore.findRouteById(routeId);
  if (!route) {
    res.status(404).json({ error: 'Selected route does not exist.' });
    return;
  }

  const stops = await dataStore.listStops();
  const originStop = stops.find((s) => s.id === route.stopIds[0]) ?? stops[0];

  const newBus: BusRecord = {
    id: `bus-${crypto.randomUUID().slice(0, 6)}`,
    registrationNumber,
    fleetCode,
    routeId,
    busType,
    capacity: Math.round(capacity),
    currentLat: originStop?.lat ?? 12.9716,
    currentLng: originStop?.lng ?? 77.5946,
    currentStopIndex: 0,
    speedKmh: 24,
    status: 'in_service',
    delayMinutes: 0,
    baselineOccupancyPct: 35,
    driverName,
    cameraTelemetry: {
      sensorId: `CAM-EDGE-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
      mode: 'privacy_preserving_edge_counter',
      facialRecognitionEnabled: false,
      piiStored: false,
      boardedCount: 18,
      alightedCount: 4,
      estimatedOnboard: 14,
      lastSyncedAt: new Date().toISOString(),
      isSimulated: true,
    },
    lastUpdatedAt: new Date().toISOString(),
    isDemoData: true,
  };

  await dataStore.createBus(newBus);
  res.status(201).json({ bus: newBus });
});

router.patch('/buses/:id', async (req, res) => {
  const id = String(req.params.id ?? '').trim();
  const patch: Partial<BusRecord> = { lastUpdatedAt: new Date().toISOString() };

  if (req.body?.status !== undefined) {
    const status = asEnumValue<BusStatus>(req.body.status, [
      'in_service',
      'delayed',
      'breakdown',
      'depot',
    ]);
    if (!status) {
      res.status(400).json({ error: 'Invalid bus status.' });
      return;
    }
    patch.status = status;
  }
  if (req.body?.routeId !== undefined) {
    const routeId = asNonEmptyString(req.body.routeId, 60);
    if (!routeId) {
      res.status(400).json({ error: 'Invalid routeId.' });
      return;
    }
    patch.routeId = routeId;
  }
  if (req.body?.driverName !== undefined) {
    const driverName = asNonEmptyString(req.body.driverName, 80);
    if (!driverName) {
      res.status(400).json({ error: 'Invalid driver name.' });
      return;
    }
    patch.driverName = driverName;
  }
  if (req.body?.delayMinutes !== undefined) {
    const delay = asFiniteNumber(req.body.delayMinutes, 0, 180);
    if (delay === null) {
      res.status(400).json({ error: 'Delay minutes must be between 0 and 180.' });
      return;
    }
    patch.delayMinutes = Math.round(delay);
  }

  const updated = await dataStore.updateBus(id, patch);
  if (!updated) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }
  res.json({ bus: updated });
});

router.delete('/buses/:id', async (req, res) => {
  const id = String(req.params.id ?? '').trim();
  const deleted = await dataStore.deleteBus(id);
  if (!deleted) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }
  res.json({ deleted: true, id });
});

// ---- ROUTE CRUD ----
router.post('/routes', async (req, res) => {
  const routeNumber = asNonEmptyString(req.body?.routeNumber, 24);
  const name = asNonEmptyString(req.body?.name, 140);
  const corridor = asNonEmptyString(req.body?.corridor, 100);
  const fareRangeInr = asNonEmptyString(req.body?.fareRangeInr ?? '₹15 – ₹45', 40);
  const stopIds = asStringArray(req.body?.stopIds, 30);
  const distanceKm = asFiniteNumber(req.body?.distanceKm ?? 18, 1, 150);
  const estimatedDurationMin = asFiniteNumber(req.body?.estimatedDurationMin ?? 45, 5, 240);
  const frequencyMin = asFiniteNumber(req.body?.frequencyMin ?? 10, 3, 90);

  if (
    !routeNumber ||
    !name ||
    !corridor ||
    !fareRangeInr ||
    !stopIds ||
    stopIds.length < 2 ||
    distanceKm === null ||
    estimatedDurationMin === null ||
    frequencyMin === null
  ) {
    res.status(400).json({
      error: 'Route requires number, name, corridor, at least 2 stops, distance, duration, and frequency.',
    });
    return;
  }

  const stops = await dataStore.listStops();
  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const origin = stopMap.get(stopIds[0])?.name ?? 'Origin Terminal';
  const destination = stopMap.get(stopIds[stopIds.length - 1])?.name ?? 'Destination Terminal';

  const newRoute: RouteRecord = {
    id: `route-${crypto.randomUUID().slice(0, 6)}`,
    routeNumber,
    name,
    origin,
    destination,
    stopIds,
    distanceKm,
    estimatedDurationMin: Math.round(estimatedDurationMin),
    frequencyMin: Math.round(frequencyMin),
    fareRangeInr,
    corridor,
    active: true,
    isDemoData: true,
  };

  await dataStore.createRoute(newRoute);
  res.status(201).json({ route: newRoute });
});

router.patch('/routes/:id', async (req, res) => {
  const id = String(req.params.id ?? '').trim();
  const patch: Partial<RouteRecord> = {};
  if (typeof req.body?.active === 'boolean') patch.active = req.body.active;
  if (req.body?.frequencyMin !== undefined) {
    const freq = asFiniteNumber(req.body.frequencyMin, 3, 90);
    if (freq === null) {
      res.status(400).json({ error: 'Frequency must be between 3 and 90 minutes.' });
      return;
    }
    patch.frequencyMin = Math.round(freq);
  }
  const updated = await dataStore.updateRoute(id, patch);
  if (!updated) {
    res.status(404).json({ error: 'Route not found.' });
    return;
  }
  res.json({ route: updated });
});

router.delete('/routes/:id', async (req, res) => {
  const id = String(req.params.id ?? '').trim();
  const deleted = await dataStore.deleteRoute(id);
  if (!deleted) {
    res.status(404).json({ error: 'Route not found.' });
    return;
  }
  res.json({ deleted: true, id });
});

// ---- STOP CRUD ----
router.post('/stops', async (req, res) => {
  const code = asNonEmptyString(req.body?.code, 20);
  const name = asNonEmptyString(req.body?.name, 120);
  const area = asNonEmptyString(req.body?.area, 80);
  const lat = asFiniteNumber(req.body?.lat, 12.6, 13.4);
  const lng = asFiniteNumber(req.body?.lng, 77.3, 78.0);
  const shelterType = asEnumValue(req.body?.shelterType ?? 'Smart Shelter', [
    'TTMC Hub',
    'Smart Shelter',
    'Standard Stop',
  ] as const);

  if (!code || !name || !area || lat === null || lng === null || !shelterType) {
    res.status(400).json({
      error: 'Valid code, name, area, Bengaluru GPS coordinates (lat 12.6-13.4, lng 77.3-78.0), and shelter type are required.',
    });
    return;
  }

  const newStop: StopRecord = {
    id: `stop-${crypto.randomUUID().slice(0, 6)}`,
    code: code.toUpperCase(),
    name,
    area,
    lat,
    lng,
    shelterType,
    isDemoData: true,
  };

  await dataStore.createStop(newStop);
  res.status(201).json({ stop: newStop });
});

router.delete('/stops/:id', async (req, res) => {
  const id = String(req.params.id ?? '').trim();
  const deleted = await dataStore.deleteStop(id);
  if (!deleted) {
    res.status(404).json({ error: 'Stop not found.' });
    return;
  }
  res.json({ deleted: true, id });
});

// ---- USER MANAGEMENT ----
router.get('/users', async (_req, res) => {
  const users = await dataStore.listUsers();
  res.json({ users: users.map((u) => dataStore.toSafeUser(u)) });
});

router.patch('/users/:id', async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id ?? '').trim();
  const patch: Record<string, unknown> = {};

  if (req.body?.status !== undefined) {
    const status = asEnumValue(req.body.status, ['active', 'suspended'] as const);
    if (!status) {
      res.status(400).json({ error: 'Invalid account status.' });
      return;
    }
    if (id === req.user!.id && status === 'suspended') {
      res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
      return;
    }
    patch.status = status;
  }

  if (req.body?.role !== undefined) {
    const role = asEnumValue<UserRole>(req.body.role, ['passenger', 'driver', 'admin']);
    if (!role) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    patch.role = role;
  }

  if (req.body?.assignedBusId !== undefined) {
    patch.assignedBusId =
      typeof req.body.assignedBusId === 'string' && req.body.assignedBusId.trim()
        ? req.body.assignedBusId.trim()
        : null;
  }

  const updated = await dataStore.updateUser(id, patch);
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  res.json({ user: dataStore.toSafeUser(updated) });
});

export default router;
