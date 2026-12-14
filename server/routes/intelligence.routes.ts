import { Router } from 'express';
import { dataStore } from '../services/dataStore';
import { enrichBus, predictRouteDemand, recommendBuses } from '../services/intelligence';
import {
  generateAdminOperationsBriefing,
  generateCommuteAdvice,
} from '../services/geminiService';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth';
import { asEnumValue, asNonEmptyString } from '../middleware/validate';
import type { CommutePreference } from '../types/domain';

const router = Router();

router.get('/recommendations', async (req, res) => {
  const originStopId =
    typeof req.query.originStopId === 'string' && req.query.originStopId.trim()
      ? req.query.originStopId.trim()
      : undefined;
  const destinationStopId =
    typeof req.query.destinationStopId === 'string' && req.query.destinationStopId.trim()
      ? req.query.destinationStopId.trim()
      : undefined;
  const preference =
    asEnumValue<CommutePreference>(req.query.preference ?? 'balanced', [
      'less_crowded',
      'fastest',
      'balanced',
    ]) ?? 'balanced';

  const [buses, routes, stops, reports] = await Promise.all([
    dataStore.listBuses(),
    dataStore.listRoutes(),
    dataStore.listStops(),
    dataStore.listReports(),
  ]);

  const recommendations = recommendBuses({
    originStopId,
    destinationStopId,
    preference,
    buses,
    routes,
    stops,
    reports,
  });

  res.json({
    preference,
    recommendations,
    isDemonstrationData: true,
  });
});

router.get('/demand', async (req, res) => {
  const routeId = typeof req.query.routeId === 'string' ? req.query.routeId.trim() : '';
  const [routes, reports] = await Promise.all([dataStore.listRoutes(), dataStore.listReports()]);

  if (routeId) {
    const route = routes.find((r) => r.id === routeId);
    if (!route) {
      res.status(404).json({ error: 'Route not found for demand forecast.' });
      return;
    }
    return res.json({
      route,
      forecast: predictRouteDemand(route, reports),
      isDemonstrationData: true,
    });
  }

  const summaries = routes.map((route) => {
    const slots = predictRouteDemand(route, reports);
    const peakSlot = slots.reduce((max, s) =>
      s.predictedDemandIndex > max.predictedDemandIndex ? s : max
    );
    const avgDemand = Math.round(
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
      avgDemandIndex: avgDemand,
      dailyEstimatedRiders,
      slots,
    };
  });

  res.json({ routes: summaries, isDemonstrationData: true });
});

router.get('/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
  const role = req.user!.role;
  const userId = req.user!.id;
  const notifications = await dataStore.listNotifications();
  const visible = notifications
    .filter((n) => n.targetRoles.includes(role))
    .map((n) => ({
      ...n,
      isRead: n.readByUserIds.includes(userId),
    }));

  res.json({ notifications: visible });
});

router.post('/notifications/:id/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id ?? '').trim();
  const updated = await dataStore.markNotificationRead(id, req.user!.id);
  if (!updated) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  res.json({ notification: updated });
});

router.post('/ai/commute-advice', requireAuth, async (req: AuthenticatedRequest, res) => {
  const question = asNonEmptyString(req.body?.question, 300);
  if (!question) {
    res.status(400).json({ error: 'Please enter a commute question (up to 300 characters).' });
    return;
  }

  try {
    const [buses, routes, stops, reports] = await Promise.all([
      dataStore.listBuses(),
      dataStore.listRoutes(),
      dataStore.listStops(),
      dataStore.listReports(),
    ]);
    const enrichedBuses = buses.map((b) => enrichBus(b, routes, stops, reports));
    const advice = await generateCommuteAdvice({
      question,
      buses: enrichedBuses,
      routes,
      reports,
    });
    res.json({ advice, model: 'gemini-4-hydrogen', isDemonstrationData: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to generate AI commute advice.';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
    res.status(status).json({ error: message });
  }
});

router.post(
  '/ai/admin-briefing',
  requireAuth,
  requireRole('admin'),
  async (_req: AuthenticatedRequest, res) => {
    try {
      const [buses, routes, stops, reports] = await Promise.all([
        dataStore.listBuses(),
        dataStore.listRoutes(),
        dataStore.listStops(),
        dataStore.listReports(),
      ]);
      const enrichedBuses = buses.map((b) => enrichBus(b, routes, stops, reports));
      const briefing = await generateAdminOperationsBriefing({
        buses: enrichedBuses,
        routes,
        reports,
      });
      res.json({ briefing, model: 'gemini-4-hydrogen', isDemonstrationData: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to generate AI operations briefing.';
      const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
      res.status(status).json({ error: message });
    }
  }
);

export default router;
