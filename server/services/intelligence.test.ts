import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyCrowdLevel,
  computeCrowdIntelligence,
  detectSuspiciousReport,
  haversineDistanceKm,
  predictRouteDemand,
  processPrivacyPreservingCameraPayload,
  recommendBuses,
} from './intelligence';
import { DEMO_BUSES, DEMO_REPORTS, DEMO_ROUTES, DEMO_STOPS } from '../data/seedData';

test('haversineDistanceKm computes realistic Bengaluru corridor distance', () => {
  // Majestic to Silk Board ~ 8-9 km straight line
  const dist = haversineDistanceKm(12.9778, 77.5713, 12.9177, 77.6238);
  assert.ok(dist > 7 && dist < 11, `Expected 7-11 km, got ${dist}`);
});

test('classifyCrowdLevel categorizes occupancy bands accurately', () => {
  assert.equal(classifyCrowdLevel(20).level, 'low');
  assert.equal(classifyCrowdLevel(50).level, 'moderate');
  assert.equal(classifyCrowdLevel(75).level, 'high');
  assert.equal(classifyCrowdLevel(92).level, 'very_high');
});

test('computeCrowdIntelligence blends fresh reports and ignores flagged suspicious reports', () => {
  const bus = DEMO_BUSES[0]; // bus-500d-1 (baseline 82%, sensor 44/52 = 85%)
  const crowd = computeCrowdIntelligence(bus, DEMO_REPORTS);

  assert.ok(crowd.occupancyPct >= 70, `Expected high occupancy, got ${crowd.occupancyPct}`);
  assert.equal(crowd.reportCountRecent, 2); // rep-103 is flagged_suspicious and must be excluded
  assert.ok(crowd.reliabilityScore >= 65 && crowd.reliabilityScore <= 99);
});

test('detectSuspiciousReport flags sharply contradictory low-crowd reports on full bus', () => {
  const bus = DEMO_BUSES[0]; // high occupancy bus
  const check = detectSuspiciousReport('low_crowd', bus, DEMO_REPORTS);
  assert.equal(check.isSuspicious, true);
  assert.ok(check.reason && check.reason.includes('diverges sharply'));

  const consistentCheck = detectSuspiciousReport('high_crowd', bus, DEMO_REPORTS);
  assert.equal(consistentCheck.isSuspicious, false);
});

test('recommendBuses prioritizes less crowded buses when preference is less_crowded', () => {
  const recs = recommendBuses({
    originStopId: 'stop-marathahalli',
    destinationStopId: 'stop-silkboard',
    preference: 'less_crowded',
    buses: DEMO_BUSES,
    routes: DEMO_ROUTES,
    stops: DEMO_STOPS,
    reports: DEMO_REPORTS,
  });

  assert.ok(recs.length >= 2, 'Expected at least 2 buses on route 500-D');
  // bus-500d-2 has ~38% occupancy vs bus-500d-1 at ~82%
  assert.equal(recs[0].bus.id, 'bus-500d-2');
  assert.equal(recs[0].isLessCrowdedAlternative, true);
});

test('predictRouteDemand generates 17 hourly slots with IT corridor rush-hour peaks', () => {
  const route500d = DEMO_ROUTES[0];
  const forecast = predictRouteDemand(route500d, DEMO_REPORTS);
  assert.equal(forecast.length, 17); // 06:00 to 22:00 inclusive

  const peak9am = forecast.find((s) => s.hour === 9)!;
  const midday2pm = forecast.find((s) => s.hour === 14)!;
  assert.ok(peak9am.predictedDemandIndex > midday2pm.predictedDemandIndex);
});

test('processPrivacyPreservingCameraPayload aggregates counts without facial recognition or PII', () => {
  const initial = DEMO_BUSES[1].cameraTelemetry;
  const updated = processPrivacyPreservingCameraPayload(initial, 6, 2, 60);
  assert.equal(updated.facialRecognitionEnabled, false);
  assert.equal(updated.piiStored, false);
  assert.equal(updated.boardedCount, initial.boardedCount + 6);
  assert.equal(updated.alightedCount, initial.alightedCount + 2);
  assert.equal(updated.estimatedOnboard, updated.boardedCount - updated.alightedCount);
});
