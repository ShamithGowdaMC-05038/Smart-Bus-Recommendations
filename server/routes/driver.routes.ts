import crypto from 'node:crypto';
import { Router } from 'express';
import { dataStore } from '../services/dataStore';
import { enrichBus, processPrivacyPreservingCameraPayload } from '../services/intelligence';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth';
import { asEnumValue, asFiniteNumber, asOptionalString } from '../middleware/validate';
import type { BusStatus } from '../types/domain';

const router = Router();

router.use(requireAuth, requireRole('driver', 'admin'));

router.get('/assignment', async (req: AuthenticatedRequest, res) => {
  const [buses, routes, stops, reports] = await Promise.all([
    dataStore.listBuses(),
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listReports(),
  ]);

  const assignedBus =
    buses.find((b) => b.id === req.user!.assignedBusId) ?? buses[0] ?? null;

  if (!assignedBus) {
    res.status(404).json({ error: 'No demonstration bus is currently assigned.' });
    return;
  }

  const route = routes.find((r) => r.id === assignedBus.routeId) ?? null;
  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const orderedStops = route
    ? route.stopIds.map((id) => stopMap.get(id)).filter(Boolean)
    : [];

  const enriched = enrichBus(assignedBus, routes, stops, reports);
  const busReports = reports.filter((r) => r.busId === assignedBus.id).slice(0, 10);

  res.json({
    bus: enriched,
    route,
    stops: orderedStops,
    recentReports: busReports,
    availableBuses: buses.map((b) => ({
      id: b.id,
      fleetCode: b.fleetCode,
      registrationNumber: b.registrationNumber,
      routeId: b.routeId,
    })),
    isDemonstrationData: true,
  });
});

router.patch('/trip-status', async (req: AuthenticatedRequest, res) => {
  const status = asEnumValue<BusStatus>(req.body?.status, [
    'in_service',
    'delayed',
    'breakdown',
    'depot',
  ]);
  const delayMinutes = asFiniteNumber(req.body?.delayMinutes ?? 0, 0, 180);
  const note = asOptionalString(req.body?.note, 260);
  const busId =
    typeof req.body?.busId === 'string' && req.body.busId.trim()
      ? req.body.busId.trim()
      : req.user!.assignedBusId;

  if (!status || delayMinutes === null || !busId) {
    res.status(400).json({ error: 'Valid busId, trip status, and delayMinutes (0-180) are required.' });
    return;
  }

  const bus = await dataStore.findBusById(busId);
  if (!bus) {
    res.status(404).json({ error: 'Assigned bus not found.' });
    return;
  }

  const speedKmh =
    status === 'breakdown' || status === 'depot'
      ? 0
      : status === 'delayed'
      ? 14
      : Math.max(22, bus.speedKmh || 24);

  const updated = await dataStore.updateBus(bus.id, {
    status,
    delayMinutes: status === 'in_service' ? 0 : Math.round(delayMinutes),
    speedKmh,
    lastUpdatedAt: new Date().toISOString(),
  });

  if (status === 'delayed' || status === 'breakdown') {
    const route = await dataStore.findRouteById(bus.routeId);
    await dataStore.createNotification({
      id: `notif-${crypto.randomUUID().slice(0, 6)}`,
      title: `Operator Update: ${bus.fleetCode} (${route?.routeNumber ?? bus.routeId}) ${status === 'breakdown' ? 'Breakdown' : 'Delayed'}`,
      message:
        note ||
        `Driver updated trip status to ${status.replace('_', ' ')} (${Math.round(delayMinutes)} min delay).`,
      category: status === 'breakdown' ? 'disruption' : 'delay',
      routeId: bus.routeId,
      busId: bus.id,
      targetRoles: ['passenger', 'driver', 'admin'],
      readByUserIds: [],
      createdAt: new Date().toISOString(),
      isDemoData: true,
    });
  }

  const [routes, stops, reports] = await Promise.all([
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listReports(),
  ]);

  res.json({
    bus: enrichBus(updated!, routes, stops, reports),
    message: 'Simulated trip status updated.',
  });
});

router.post('/location', async (req: AuthenticatedRequest, res) => {
  const busId =
    typeof req.body?.busId === 'string' && req.body.busId.trim()
      ? req.body.busId.trim()
      : req.user!.assignedBusId;

  if (!busId) {
    res.status(400).json({ error: 'Bus ID is required.' });
    return;
  }

  const bus = await dataStore.findBusById(busId);
  if (!bus) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }

  const [routes, stops, reports] = await Promise.all([
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listReports(),
  ]);

  const route = routes.find((r) => r.id === bus.routeId);
  if (!route || route.stopIds.length === 0) {
    res.status(400).json({ error: 'Bus has no route stops configured.' });
    return;
  }

  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const requestedStopIndex = asFiniteNumber(
    req.body?.stopIndex ?? (bus.currentStopIndex + 1) % route.stopIds.length,
    0,
    route.stopIds.length - 1
  );

  if (requestedStopIndex === null) {
    res.status(400).json({ error: 'Invalid stop index for route.' });
    return;
  }

  const targetStop = stopMap.get(route.stopIds[Math.round(requestedStopIndex)]);
  if (!targetStop) {
    res.status(404).json({ error: 'Target stop coordinates not found.' });
    return;
  }

  const deltaBoarded = asFiniteNumber(req.body?.deltaBoarded ?? 4, 0, 30) ?? 4;
  const deltaAlighted = asFiniteNumber(req.body?.deltaAlighted ?? 3, 0, 30) ?? 3;

  const nextCamera = processPrivacyPreservingCameraPayload(
    bus.cameraTelemetry,
    deltaBoarded,
    deltaAlighted,
    bus.capacity
  );

  const updated = await dataStore.updateBus(bus.id, {
    currentStopIndex: Math.round(requestedStopIndex),
    currentLat: targetStop.lat,
    currentLng: targetStop.lng,
    cameraTelemetry: nextCamera,
    lastUpdatedAt: new Date().toISOString(),
  });

  res.json({
    bus: enrichBus(updated!, routes, stops, reports),
    currentStop: targetStop,
    message: `Simulated location updated to ${targetStop.name}.`,
  });
});

export default router;
