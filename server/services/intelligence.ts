import type {
  BusRecord,
  CameraSensorTelemetry,
  CommutePreference,
  CrowdIntelligenceSummary,
  CrowdLevel,
  DemandSlot,
  EnrichedBus,
  RecommendationItem,
  ReportRecord,
  ReportType,
  RouteRecord,
  StopRecord,
} from '../types/domain';

const CROWD_REPORT_TO_PCT: Partial<Record<ReportType, number>> = {
  low_crowd: 22,
  moderate_crowd: 52,
  high_crowd: 78,
  very_high_crowd: 94,
};

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function classifyCrowdLevel(occupancyPct: number): { level: CrowdLevel; label: string } {
  if (occupancyPct < 38) return { level: 'low', label: 'Low Crowd' };
  if (occupancyPct < 65) return { level: 'moderate', label: 'Moderate Crowd' };
  if (occupancyPct < 85) return { level: 'high', label: 'High Crowd' };
  return { level: 'very_high', label: 'Very High Crowd' };
}

export function estimateEtaMinutes(
  distanceKm: number,
  speedKmh: number,
  delayMinutes: number
): number {
  const effectiveSpeed = Math.max(10, speedKmh || 20);
  const baseMin = (Math.max(0.2, distanceKm) / effectiveSpeed) * 60;
  return Math.max(1, Math.round(baseMin + Math.max(0, delayMinutes) * 0.45));
}

/**
 * Core Innovation Module B & C:
 * Crowd Intelligence + Crowd Reliability calculation.
 */
export function computeCrowdIntelligence(
  bus: BusRecord,
  reports: ReportRecord[],
  nowMs: number = Date.now()
): CrowdIntelligenceSummary {
  const windowMs = 45 * 60_000;
  const recentCrowdReports = reports.filter((r) => {
    if (r.busId !== bus.id) return false;
    if (r.status === 'flagged_suspicious' || r.status === 'resolved') return false;
    if (CROWD_REPORT_TO_PCT[r.reportType] === undefined) return false;
    const age = nowMs - new Date(r.createdAt).getTime();
    return age >= 0 && age <= windowMs;
  });

  const sensorPct =
    bus.capacity > 0
      ? Math.min(100, Math.max(0, Math.round((bus.cameraTelemetry.estimatedOnboard / bus.capacity) * 100)))
      : bus.baselineOccupancyPct;

  const dataSources: string[] = ['Historical corridor baseline', 'Simulated privacy-preserving door counter'];

  let weightedReportSum = 0;
  let totalReportWeight = 0;
  let freshnessAccumulator = 0;
  const reportValues: number[] = [];
  const uniqueReporters = new Set<string>();

  for (const rep of recentCrowdReports) {
    const pct = CROWD_REPORT_TO_PCT[rep.reportType]!;
    const ageMinutes = Math.max(0, (nowMs - new Date(rep.createdAt).getTime()) / 60_000);
    const freshness = Math.max(0.15, 1 - ageMinutes / 45);
    const verificationBoost = rep.status === 'verified' ? 1.25 : 1.0;
    const weight = freshness * verificationBoost;

    weightedReportSum += pct * weight;
    totalReportWeight += weight;
    freshnessAccumulator += freshness;
    reportValues.push(pct);
    uniqueReporters.add(rep.userId);
  }

  let occupancyPct: number;
  if (totalReportWeight > 0) {
    const reportsAvg = weightedReportSum / totalReportWeight;
    dataSources.unshift(`${recentCrowdReports.length} recent passenger report(s)`);
    // Blend 50% passenger reports, 35% edge door sensor, 15% historical baseline
    occupancyPct = Math.round(reportsAvg * 0.5 + sensorPct * 0.35 + bus.baselineOccupancyPct * 0.15);
  } else {
    // Blend 65% simulated edge door sensor, 35% historical baseline
    occupancyPct = Math.round(sensorPct * 0.65 + bus.baselineOccupancyPct * 0.35);
  }

  occupancyPct = Math.min(100, Math.max(0, occupancyPct));

  // Reliability sub-scores (0-100)
  const freshnessScore =
    recentCrowdReports.length > 0
      ? Math.round((freshnessAccumulator / recentCrowdReports.length) * 100)
      : 58; // Sensor telemetry still provides baseline freshness

  const volumeScore = Math.min(100, 35 + uniqueReporters.size * 22);

  let consistencyScore = 82;
  if (reportValues.length > 0) {
    const allPoints = [...reportValues, sensorPct];
    const mean = allPoints.reduce((acc, v) => acc + v, 0) / allPoints.length;
    const variance =
      allPoints.reduce((acc, v) => acc + (v - mean) ** 2, 0) / allPoints.length;
    const stdDev = Math.sqrt(variance);
    consistencyScore = Math.max(25, Math.min(100, Math.round(100 - stdDev * 1.45)));
  }

  const reliabilityScore = Math.min(
    99,
    Math.max(20, Math.round(freshnessScore * 0.35 + volumeScore * 0.3 + consistencyScore * 0.35))
  );

  const reliabilityLabel: 'High' | 'Medium' | 'Low' =
    reliabilityScore >= 75 ? 'High' : reliabilityScore >= 52 ? 'Medium' : 'Low';

  const { level, label } = classifyCrowdLevel(occupancyPct);
  const estimatedPassengers = Math.round((occupancyPct / 100) * bus.capacity);

  return {
    occupancyPct,
    level,
    label,
    estimatedPassengers,
    capacity: bus.capacity,
    reliabilityScore,
    reliabilityLabel,
    reportCountRecent: recentCrowdReports.length,
    freshnessScore,
    consistencyScore,
    dataSources,
  };
}

/**
 * Automatically evaluates whether a newly submitted passenger report conflicts sharply
 * with existing recent telemetry/reports so Admin can review suspicious submissions.
 */
export function detectSuspiciousReport(
  reportType: ReportType,
  bus: BusRecord,
  existingReports: ReportRecord[],
  nowMs: number = Date.now()
): { isSuspicious: boolean; reason: string | null } {
  const reportedPct = CROWD_REPORT_TO_PCT[reportType];
  if (reportedPct === undefined) {
    return { isSuspicious: false, reason: null };
  }

  const currentCrowd = computeCrowdIntelligence(bus, existingReports, nowMs);
  const gap = Math.abs(reportedPct - currentCrowd.occupancyPct);

  if (gap >= 52 && (currentCrowd.reportCountRecent >= 1 || bus.cameraTelemetry.estimatedOnboard > 0)) {
    return {
      isSuspicious: true,
      reason: `Reported occupancy (${reportedPct}%) diverges sharply from current consensus & door counter estimate (${currentCrowd.occupancyPct}%).`,
    };
  }

  return { isSuspicious: false, reason: null };
}

export function enrichBus(
  bus: BusRecord,
  routes: RouteRecord[],
  stops: StopRecord[],
  reports: ReportRecord[],
  nowMs: number = Date.now()
): EnrichedBus {
  const route = routes.find((r) => r.id === bus.routeId);
  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const routeStops = route
    ? route.stopIds.map((id) => stopMap.get(id)).filter((s): s is StopRecord => Boolean(s))
    : [];

  const nextStopIdx =
    routeStops.length > 0 ? Math.min(bus.currentStopIndex + 1, routeStops.length - 1) : 0;
  const nextStop = routeStops[nextStopIdx];
  const distKm = nextStop
    ? haversineDistanceKm(bus.currentLat, bus.currentLng, nextStop.lat, nextStop.lng)
    : 1.8;

  return {
    ...bus,
    routeNumber: route?.routeNumber ?? 'N/A',
    routeName: route?.name ?? 'Unassigned Route',
    nextStopName: nextStop?.name ?? 'Terminal',
    etaNextStopMin: bus.status === 'breakdown' ? 45 : estimateEtaMinutes(distKm, bus.speedKmh, bus.delayMinutes),
    crowd: computeCrowdIntelligence(bus, reports, nowMs),
  };
}

/**
 * Core Innovation Module D:
 * Smart Bus Recommendation Engine.
 */
export function recommendBuses(params: {
  originStopId?: string;
  destinationStopId?: string;
  preference: CommutePreference;
  buses: BusRecord[];
  routes: RouteRecord[];
  stops: StopRecord[];
  reports: ReportRecord[];
  nowMs?: number;
}): RecommendationItem[] {
  const { originStopId, destinationStopId, preference, buses, routes, stops, reports, nowMs = Date.now() } = params;
  const stopMap = new Map(stops.map((s) => [s.id, s]));

  const matchingRoutes = routes.filter((route) => {
    if (!route.active) return false;
    if (originStopId && destinationStopId) {
      const oIdx = route.stopIds.indexOf(originStopId);
      const dIdx = route.stopIds.indexOf(destinationStopId);
      return oIdx !== -1 && dIdx !== -1 && oIdx !== dIdx;
    }
    if (originStopId) return route.stopIds.includes(originStopId);
    if (destinationStopId) return route.stopIds.includes(destinationStopId);
    return true;
  });

  const matchingRouteIds = new Set(matchingRoutes.map((r) => r.id));
  const candidates = buses.filter((b) => matchingRouteIds.has(b.routeId) && b.status !== 'depot');

  const weights =
    preference === 'less_crowded'
      ? { crowd: 0.62, eta: 0.23, reliability: 0.15 }
      : preference === 'fastest'
      ? { crowd: 0.2, eta: 0.65, reliability: 0.15 }
      : { crowd: 0.42, eta: 0.43, reliability: 0.15 };

  const items: RecommendationItem[] = candidates.map((bus) => {
    const route = routes.find((r) => r.id === bus.routeId)!;
    const enriched = enrichBus(bus, routes, stops, reports, nowMs);

    const originStop =
      (originStopId ? stopMap.get(originStopId) : stopMap.get(route.stopIds[0])) ??
      stopMap.get(route.stopIds[0]);
    const destStop =
      (destinationStopId
        ? stopMap.get(destinationStopId)
        : stopMap.get(route.stopIds[route.stopIds.length - 1])) ??
      stopMap.get(route.stopIds[route.stopIds.length - 1]);

    const distToOrigin = originStop
      ? haversineDistanceKm(bus.currentLat, bus.currentLng, originStop.lat, originStop.lng)
      : 2.5;
    const estimatedArrivalMin =
      bus.status === 'breakdown'
        ? 60
        : estimateEtaMinutes(distToOrigin, bus.speedKmh, bus.delayMinutes);

    const tripDist =
      originStop && destStop
        ? Math.max(2, haversineDistanceKm(originStop.lat, originStop.lng, destStop.lat, destStop.lng))
        : route.distanceKm;
    const estimatedTravelMin = Math.max(8, Math.round((tripDist / Math.max(16, bus.speedKmh)) * 60));

    const crowdScore = 100 - enriched.crowd.occupancyPct;
    const etaScore = Math.max(0, 100 - estimatedArrivalMin * 2.4);
    const statusPenalty = bus.status === 'breakdown' ? 50 : bus.status === 'delayed' ? 12 : 0;

    const suitabilityScore = Math.max(
      1,
      Math.min(
        99,
        Math.round(
          crowdScore * weights.crowd +
            etaScore * weights.eta +
            enriched.crowd.reliabilityScore * weights.reliability -
            statusPenalty
        )
      )
    );

    const isLessCrowdedAlternative = enriched.crowd.occupancyPct <= 45 && bus.status === 'in_service';

    let reason = '';
    if (bus.status === 'breakdown') {
      reason = 'Currently experiencing a reported breakdown; avoid unless service resumes.';
    } else if (isLessCrowdedAlternative) {
      reason = `Comfortable ${enriched.crowd.occupancyPct}% estimated occupancy with ${enriched.crowd.reliabilityLabel.toLowerCase()} reliability (${enriched.crowd.reliabilityScore}%).`;
    } else if (estimatedArrivalMin <= 8) {
      reason = `Earliest arrival (~${estimatedArrivalMin} min), though crowd is ${enriched.crowd.label.toLowerCase()}.`;
    } else {
      reason = `Balanced option on ${route.routeNumber} with ~${estimatedArrivalMin} min arrival and ${enriched.crowd.occupancyPct}% crowd.`;
    }

    return {
      bus: enriched,
      originStopName: originStop?.name ?? route.origin,
      destinationStopName: destStop?.name ?? route.destination,
      estimatedArrivalMin,
      estimatedTravelMin,
      suitabilityScore,
      reason,
      isLessCrowdedAlternative,
    };
  });

  return items.sort((a, b) => b.suitabilityScore - a.suitabilityScore);
}

/**
 * Core Innovation Module F:
 * Passenger Demand Prediction across operational hours (06:00 - 22:00).
 */
export function predictRouteDemand(
  route: RouteRecord,
  routeReports: ReportRecord[]
): DemandSlot[] {
  const isITCorridor =
    route.corridor.toLowerCase().includes('it') ||
    route.corridor.toLowerCase().includes('tech') ||
    route.corridor.toLowerCase().includes('whitefield') ||
    route.routeNumber.startsWith('500');
  const isAirport = route.routeNumber.startsWith('KIA');

  const highCrowdSignals = routeReports.filter(
    (r) =>
      r.routeId === route.id &&
      r.status !== 'flagged_suspicious' &&
      (r.reportType === 'high_crowd' || r.reportType === 'very_high_crowd')
  ).length;
  const reportBoost = Math.min(12, highCrowdSignals * 3);

  const slots: DemandSlot[] = [];
  for (let hour = 6; hour <= 22; hour++) {
    let baseDemand = 34;

    if (isAirport) {
      // Steady early morning and late evening airport peaks
      if (hour >= 6 && hour <= 9) baseDemand = 64;
      else if (hour >= 17 && hour <= 21) baseDemand = 72;
      else baseDemand = 48;
    } else if (isITCorridor) {
      // Strong Bengaluru IT peak curves (08:00-11:00 and 17:00-20:00)
      if (hour === 8 || hour === 9 || hour === 10) baseDemand = 82 + (hour === 9 ? 10 : 0);
      else if (hour === 18 || hour === 19) baseDemand = 88;
      else if (hour === 17 || hour === 20) baseDemand = 74;
      else if (hour >= 12 && hour <= 15) baseDemand = 42;
      else baseDemand = 50;
    } else {
      // General urban commuter curve
      if (hour === 8 || hour === 9) baseDemand = 76;
      else if (hour === 17 || hour === 18 || hour === 19) baseDemand = 78;
      else if (hour >= 11 && hour <= 15) baseDemand = 48;
      else baseDemand = 40;
    }

    const predictedDemandIndex = Math.min(98, Math.max(15, baseDemand + reportBoost));
    const estimatedPassengersPerHour = Math.round(predictedDemandIndex * (isAirport ? 4.2 : 8.6));
    const { level } = classifyCrowdLevel(predictedDemandIndex);
    const recommendedFrequencyMin =
      predictedDemandIndex >= 80
        ? Math.max(5, Math.round(route.frequencyMin * 0.65))
        : predictedDemandIndex >= 60
        ? route.frequencyMin
        : Math.min(25, Math.round(route.frequencyMin * 1.4));

    slots.push({
      hourLabel: `${hour.toString().padStart(2, '0')}:00`,
      hour,
      predictedDemandIndex,
      estimatedPassengersPerHour,
      level,
      recommendedFrequencyMin,
    });
  }

  return slots;
}

/**
 * Core Innovation Module G:
 * Extensible privacy-preserving edge camera counter ingestion (strictly NO facial recognition or PII).
 */
export function processPrivacyPreservingCameraPayload(
  existing: CameraSensorTelemetry,
  deltaBoarded: number,
  deltaAlighted: number,
  busCapacity: number
): CameraSensorTelemetry {
  const safeBoarded = Math.max(0, Math.min(40, Math.round(deltaBoarded)));
  const safeAlighted = Math.max(0, Math.min(40, Math.round(deltaAlighted)));

  const boardedCount = existing.boardedCount + safeBoarded;
  const alightedCount = Math.min(boardedCount, existing.alightedCount + safeAlighted);
  const estimatedOnboard = Math.min(busCapacity, Math.max(0, boardedCount - alightedCount));

  return {
    sensorId: existing.sensorId,
    mode: 'privacy_preserving_edge_counter',
    facialRecognitionEnabled: false,
    piiStored: false,
    boardedCount,
    alightedCount,
    estimatedOnboard,
    lastSyncedAt: new Date().toISOString(),
    isSimulated: true,
  };
}
