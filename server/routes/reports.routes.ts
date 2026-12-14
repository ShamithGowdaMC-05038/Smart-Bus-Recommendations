import crypto from 'node:crypto';
import { Router } from 'express';
import { dataStore } from '../services/dataStore';
import { detectSuspiciousReport, enrichBus } from '../services/intelligence';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth';
import { asEnumValue, asNonEmptyString, asOptionalString } from '../middleware/validate';
import type { ReportRecord, ReportStatus, ReportType } from '../types/domain';

const router = Router();

const ALLOWED_REPORT_TYPES: readonly ReportType[] = [
  'low_crowd',
  'moderate_crowd',
  'high_crowd',
  'very_high_crowd',
  'bus_delay',
  'bus_breakdown',
  'route_disruption',
];

const ALLOWED_REPORT_STATUSES: readonly ReportStatus[] = [
  'active',
  'verified',
  'flagged_suspicious',
  'resolved',
];

router.get('/', async (req, res) => {
  const busId = typeof req.query.busId === 'string' ? req.query.busId.trim() : '';
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

  const [reports, buses, routes] = await Promise.all([
    dataStore.listReports(),
    dataStore.listBuses(),
    dataStore.listRoutes(),
  ]);

  const busMap = new Map(buses.map((b) => [b.id, b]));
  const routeMap = new Map(routes.map((r) => [r.id, r]));

  const filtered = reports.filter((r) => {
    if (busId && r.busId !== busId) return false;
    if (routeId && r.routeId !== routeId) return false;
    if (status && r.status !== status) return false;
    return true;
  });

  const enriched = filtered.map((r) => ({
    ...r,
    busFleetCode: busMap.get(r.busId)?.fleetCode ?? r.busId,
    routeNumber: routeMap.get(r.routeId)?.routeNumber ?? r.routeId,
  }));

  res.json({ reports: enriched, isDemonstrationData: true });
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const busId = asNonEmptyString(req.body?.busId, 80);
  const reportType = asEnumValue<ReportType>(req.body?.reportType, ALLOWED_REPORT_TYPES);
  const description = asOptionalString(req.body?.description, 320);

  if (!busId) {
    res.status(400).json({ error: 'Please select a bus to report on.' });
    return;
  }
  if (!reportType) {
    res.status(400).json({ error: 'Please choose a valid report category.' });
    return;
  }

  const bus = await dataStore.findBusById(busId);
  if (!bus) {
    res.status(404).json({ error: 'Selected bus was not found.' });
    return;
  }

  const [existingReports, routes, stops] = await Promise.all([
    dataStore.listReports(),
    dataStore.listRoutes(),
    dataStore.listStops(),
  ]);

  const anomaly = detectSuspiciousReport(reportType, bus, existingReports);

  const newReport: ReportRecord = {
    id: `rep-${crypto.randomUUID().slice(0, 6)}`,
    userId: req.user!.id,
    userName: req.user!.name,
    busId: bus.id,
    routeId: bus.routeId,
    reportType,
    description: description || 'Submitted via NammaBus passenger report console.',
    status: anomaly.isSuspicious ? 'flagged_suspicious' : 'active',
    suspiciousReason: anomaly.reason,
    createdAt: new Date().toISOString(),
    isDemoData: true,
  };

  await dataStore.createReport(newReport);

  // Update operational status when disruption/breakdown/delay is reported
  if (reportType === 'bus_delay') {
    await dataStore.updateBus(bus.id, {
      status: 'delayed',
      delayMinutes: Math.max(bus.delayMinutes, 10),
      lastUpdatedAt: new Date().toISOString(),
    });
  } else if (reportType === 'bus_breakdown') {
    await dataStore.updateBus(bus.id, {
      status: 'breakdown',
      speedKmh: 0,
      delayMinutes: Math.max(bus.delayMinutes, 25),
      lastUpdatedAt: new Date().toISOString(),
    });
  }

  const route = routes.find((r) => r.id === bus.routeId);
  if (anomaly.isSuspicious) {
    await dataStore.createNotification({
      id: `notif-${crypto.randomUUID().slice(0, 6)}`,
      title: `Suspicious Report Auto-Flagged (${bus.fleetCode})`,
      message: `${req.user!.name} reported "${reportType.replace(/_/g, ' ')}" on Route ${route?.routeNumber ?? bus.routeId}. ${anomaly.reason}`,
      category: 'disruption',
      routeId: bus.routeId,
      busId: bus.id,
      targetRoles: ['admin'],
      readByUserIds: [],
      createdAt: new Date().toISOString(),
      isDemoData: true,
    });
  } else if (
    reportType === 'bus_delay' ||
    reportType === 'bus_breakdown' ||
    reportType === 'route_disruption'
  ) {
    await dataStore.createNotification({
      id: `notif-${crypto.randomUUID().slice(0, 6)}`,
      title: `Passenger Advisory: ${route?.routeNumber ?? 'BMTC Route'} (${reportType.replace(/_/g, ' ')})`,
      message: `${bus.fleetCode}: ${newReport.description}`,
      category: reportType === 'bus_delay' ? 'delay' : 'disruption',
      routeId: bus.routeId,
      busId: bus.id,
      targetRoles: ['passenger', 'driver', 'admin'],
      readByUserIds: [],
      createdAt: new Date().toISOString(),
      isDemoData: true,
    });
  }

  const updatedReports = await dataStore.listReports();
  const updatedBusRecord = (await dataStore.findBusById(bus.id)) ?? bus;
  const enrichedBus = enrichBus(updatedBusRecord, routes, stops, updatedReports);

  res.status(201).json({
    report: newReport,
    flaggedSuspicious: anomaly.isSuspicious,
    updatedBus: enrichedBus,
  });
});

router.patch(
  '/:id/status',
  requireAuth,
  requireRole('admin'),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id ?? '').trim();
    const status = asEnumValue<ReportStatus>(req.body?.status, ALLOWED_REPORT_STATUSES);
    const suspiciousReason =
      typeof req.body?.suspiciousReason === 'string'
        ? req.body.suspiciousReason.trim().slice(0, 240)
        : undefined;

    if (!status) {
      res.status(400).json({ error: 'Invalid report review status.' });
      return;
    }

    const patch: Partial<ReportRecord> = { status };
    if (status === 'verified' || status === 'resolved') {
      patch.suspiciousReason = null;
    } else if (suspiciousReason !== undefined) {
      patch.suspiciousReason = suspiciousReason;
    }

    const updated = await dataStore.updateReport(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Report not found.' });
      return;
    }

    res.json({ report: updated });
  }
);

export default router;
