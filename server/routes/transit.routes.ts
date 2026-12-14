import { Router } from 'express';
import { dataStore } from '../services/dataStore';
import { getStorageStatus } from '../config/db';
import {
  enrichBus,
  predictRouteDemand,
  processPrivacyPreservingCameraPayload,
} from '../services/intelligence';
import { requireAuth } from '../middleware/auth';
import { asFiniteNumber } from '../middleware/validate';

const router = Router();

router.get('/overview', async (_req, res) => {
  const [routes, stops, buses, reports] = await Promise.all([
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listBuses(),
    dataStore.listReports(),
  ]);

  const enriched = buses.map((b) => enrichBus(b, routes, stops, reports));
  const avgOccupancy =
    enriched.length > 0
      ? Math.round(enriched.reduce((acc, b) => acc + b.crowd.occupancyPct, 0) / enriched.length)
      : 0;
  const avgReliability =
    enriched.length > 0
      ? Math.round(enriched.reduce((acc, b) => acc + b.crowd.reliabilityScore, 0) / enriched.length)
      : 0;

  res.json({
    isDemonstrationData: true,
    notice:
      'Demonstration dataset modeled on Bangalore BMTC corridors. Not connected to official live BMTC GPS or camera systems.',
    storage: getStorageStatus(),
    metrics: {
      activeRoutes: routes.filter((r) => r.active).length,
      totalStops: stops.length,
      trackedDemoBuses: buses.filter((b) => b.status !== 'depot').length,
      delayedBuses: buses.filter((b) => b.status === 'delayed').length,
      avgOccupancyPct: avgOccupancy,
      avgReliabilityScore: avgReliability,
      recentReports: reports.length,
    },
  });
});

router.get('/stops', async (_req, res) => {
  const stops = await dataStore.listStops();
  res.json({ stops, isDemonstrationData: true });
});

router.get('/routes', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const [routes, stops, buses, reports] = await Promise.all([
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listBuses(),
    dataStore.listReports(),
  ]);

  const stopMap = new Map(stops.map((s) => [s.id, s]));

  const filtered = routes.filter((route) => {
    if (!query) return true;
    const stopNames = route.stopIds
      .map((id) => stopMap.get(id)?.name.toLowerCase() ?? '')
      .join(' ');
    return (
      route.routeNumber.toLowerCase().includes(query) ||
      route.name.toLowerCase().includes(query) ||
      route.origin.toLowerCase().includes(query) ||
      route.destination.toLowerCase().includes(query) ||
      route.corridor.toLowerCase().includes(query) ||
      stopNames.includes(query)
    );
  });

  const enrichedRoutes = filtered.map((route) => {
    const routeBuses = buses
      .filter((b) => b.routeId === route.id)
      .map((b) => enrichBus(b, routes, stops, reports));
    const avgCrowdPct =
      routeBuses.length > 0
        ? Math.round(routeBuses.reduce((a, b) => a + b.crowd.occupancyPct, 0) / routeBuses.length)
        : 0;
    const minEta =
      routeBuses.length > 0 ? Math.min(...routeBuses.map((b) => b.etaNextStopMin)) : route.frequencyMin;

    return {
      ...route,
      stops: route.stopIds.map((id) => stopMap.get(id)).filter(Boolean),
      activeBusCount: routeBuses.length,
      avgCrowdPct,
      nextArrivalMin: minEta,
    };
  });

  res.json({ routes: enrichedRoutes, isDemonstrationData: true });
});

router.get('/routes/:id', async (req, res) => {
  const routeId = String(req.params.id ?? '').trim();
  const route = await dataStore.findRouteById(routeId);
  if (!route) {
    res.status(404).json({ error: 'Route not found.' });
    return;
  }

  const [stops, buses, reports] = await Promise.all([
    dataStore.listStops(),
    dataStore.listBuses(),
    dataStore.listReports(),
  ]);

  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const orderedStops = route.stopIds.map((id) => stopMap.get(id)).filter(Boolean);
  const routeBuses = buses
    .filter((b) => b.routeId === route.id)
    .map((b) => enrichBus(b, [route], stops, reports));
  const routeReports = reports.filter((r) => r.routeId === route.id).slice(0, 12);
  const demandForecast = predictRouteDemand(route, routeReports);

  res.json({
    route,
    stops: orderedStops,
    buses: routeBuses,
    recentReports: routeReports,
    demandForecast,
    isDemonstrationData: true,
  });
});

router.get('/buses', async (req, res) => {
  const routeIdFilter = typeof req.query.routeId === 'string' ? req.query.routeId.trim() : '';
  const [routes, stops, buses, reports] = await Promise.all([
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listBuses(),
    dataStore.listReports(),
  ]);

  const filtered = routeIdFilter ? buses.filter((b) => b.routeId === routeIdFilter) : buses;
  const enriched = filtered.map((b) => enrichBus(b, routes, stops, reports));
  res.json({ buses: enriched, isDemonstrationData: true });
});

/**
 * Advances simulated demonstration bus coordinates along their route corridors
 * and updates simulated privacy-preserving edge door counters.
 */
router.post('/simulate-step', requireAuth, async (_req, res) => {
  const [routes, stops, buses, reports] = await Promise.all([
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listBuses(),
    dataStore.listReports(),
  ]);

  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const routeMap = new Map(routes.map((r) => [r.id, r]));

  for (const bus of buses) {
    if (bus.status === 'breakdown' || bus.status === 'depot') continue;
    const route = routeMap.get(bus.routeId);
    if (!route || route.stopIds.length < 2) continue;

    const nextIdx = (bus.currentStopIndex + 1) % route.stopIds.length;
    const targetStop = stopMap.get(route.stopIds[nextIdx]);
    if (!targetStop) continue;

    // Move 45% closer to the next stop on each step, snapping when close
    const dLat = targetStop.lat - bus.currentLat;
    const dLng = targetStop.lng - bus.currentLng;
    const closeEnough = Math.hypot(dLat, dLng) < 0.008;

    const newLat = closeEnough ? targetStop.lat : Number((bus.currentLat + dLat * 0.45).toFixed(5));
    const newLng = closeEnough ? targetStop.lng : Number((bus.currentLng + dLng * 0.45).toFixed(5));
    const newStopIndex = closeEnough ? nextIdx : bus.currentStopIndex;

    const deltaBoard = closeEnough ? (bus.id.charCodeAt(bus.id.length - 1) % 5) + 1 : 0;
    const deltaAlight = closeEnough ? (bus.id.charCodeAt(bus.id.length - 1) % 4) + 1 : 0;

    const updatedCamera = closeEnough
      ? processPrivacyPreservingCameraPayload(bus.cameraTelemetry, deltaBoard, deltaAlight, bus.capacity)
      : bus.cameraTelemetry;

    await dataStore.updateBus(bus.id, {
      currentLat: newLat,
      currentLng: newLng,
      currentStopIndex: newStopIndex,
      cameraTelemetry: updatedCamera,
      lastUpdatedAt: new Date().toISOString(),
    });
  }

  const updatedBuses = (await dataStore.listBuses()).map((b) => enrichBus(b, routes, stops, reports));
  res.json({
    buses: updatedBuses,
    message: 'Simulated demonstration fleet positions advanced along Bangalore corridors.',
  });
});

/**
 * Core Innovation Module G: Extensible Privacy-Preserving Camera Sensor Endpoint.
 * Accepts ONLY aggregated anonymous boarding/alighting counts. Rejects any PII/biometric payload.
 */
router.post('/camera-sensor/:busId', requireAuth, async (req, res) => {
  const busId = String(req.params.busId ?? '').trim();

  // Privacy safeguard: explicitly reject biometric or image fields
  const forbiddenKeys = ['faceEmbedding', 'image', 'frame', 'passengerName', 'biometricId'];
  for (const key of forbiddenKeys) {
    if (req.body && key in req.body) {
      res.status(400).json({
        error:
          'Privacy policy violation: NammaBus camera module accepts aggregated anonymous counts only. No facial recognition or personal identifiers permitted.',
      });
      return;
    }
  }

  const deltaBoarded = asFiniteNumber(req.body?.deltaBoarded ?? 0, 0, 40);
  const deltaAlighted = asFiniteNumber(req.body?.deltaAlighted ?? 0, 0, 40);
  if (deltaBoarded === null || deltaAlighted === null) {
    res.status(400).json({ error: 'deltaBoarded and deltaAlighted must be numbers between 0 and 40.' });
    return;
  }

  const bus = await dataStore.findBusById(busId);
  if (!bus) {
    res.status(404).json({ error: 'Bus not found.' });
    return;
  }

  const nextTelemetry = processPrivacyPreservingCameraPayload(
    bus.cameraTelemetry,
    deltaBoarded,
    deltaAlighted,
    bus.capacity
  );

  const updated = await dataStore.updateBus(bus.id, {
    cameraTelemetry: nextTelemetry,
    lastUpdatedAt: new Date().toISOString(),
  });

  res.json({
    bus: updated,
    privacyGuarantee: {
      facialRecognitionEnabled: false,
      piiStored: false,
      aggregationMode: 'edge_door_count_only',
    },
  });
});

export default router;
