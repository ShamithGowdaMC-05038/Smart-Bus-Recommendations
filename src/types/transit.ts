export type UserRole = 'passenger' | 'driver' | 'admin';
export type CrowdLevel = 'low' | 'moderate' | 'high' | 'very_high';
export type BusType = 'Vayu Vajra AC' | 'Vajra AC' | 'Electric Non-AC' | 'Ordinary';
export type BusStatus = 'in_service' | 'delayed' | 'breakdown' | 'depot';
export type ReportType =
  | 'low_crowd'
  | 'moderate_crowd'
  | 'high_crowd'
  | 'very_high_crowd'
  | 'bus_delay'
  | 'bus_breakdown'
  | 'route_disruption';
export type ReportStatus = 'active' | 'verified' | 'flagged_suspicious' | 'resolved';
export type CommutePreference = 'less_crowded' | 'fastest' | 'balanced';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'suspended';
  assignedBusId?: string | null;
  commutePreference: CommutePreference;
  favoriteRouteIds: string[];
  createdAt: string;
}

export interface StopRecord {
  id: string;
  code: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  shelterType: 'TTMC Hub' | 'Smart Shelter' | 'Standard Stop';
  isDemoData: boolean;
}

export interface RouteSummary {
  id: string;
  routeNumber: string;
  name: string;
  origin: string;
  destination: string;
  stopIds: string[];
  stops?: StopRecord[];
  distanceKm: number;
  estimatedDurationMin: number;
  frequencyMin: number;
  fareRangeInr: string;
  corridor: string;
  active: boolean;
  activeBusCount?: number;
  avgCrowdPct?: number;
  nextArrivalMin?: number;
  isDemoData: boolean;
}

export interface CameraSensorTelemetry {
  sensorId: string;
  mode: 'privacy_preserving_edge_counter';
  facialRecognitionEnabled: false;
  piiStored: false;
  boardedCount: number;
  alightedCount: number;
  estimatedOnboard: number;
  lastSyncedAt: string;
  isSimulated: true;
}

export interface CrowdIntelligenceSummary {
  occupancyPct: number;
  level: CrowdLevel;
  label: string;
  estimatedPassengers: number;
  capacity: number;
  reliabilityScore: number;
  reliabilityLabel: 'High' | 'Medium' | 'Low';
  reportCountRecent: number;
  freshnessScore: number;
  consistencyScore: number;
  dataSources: string[];
}

export interface EnrichedBus {
  id: string;
  registrationNumber: string;
  fleetCode: string;
  routeId: string;
  routeNumber: string;
  routeName: string;
  busType: BusType;
  capacity: number;
  currentLat: number;
  currentLng: number;
  currentStopIndex: number;
  speedKmh: number;
  status: BusStatus;
  delayMinutes: number;
  baselineOccupancyPct: number;
  driverName: string;
  nextStopName: string;
  etaNextStopMin: number;
  crowd: CrowdIntelligenceSummary;
  cameraTelemetry: CameraSensorTelemetry;
  lastUpdatedAt: string;
  isDemoData: boolean;
}

export interface ReportRecord {
  id: string;
  userId: string;
  userName: string;
  busId: string;
  routeId: string;
  busFleetCode?: string;
  routeNumber?: string;
  reportType: ReportType;
  description: string;
  status: ReportStatus;
  suspiciousReason?: string | null;
  createdAt: string;
  isDemoData: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: 'delay' | 'crowd' | 'disruption' | 'recommendation' | 'system';
  routeId?: string | null;
  busId?: string | null;
  targetRoles: UserRole[];
  isRead: boolean;
  createdAt: string;
  isDemoData: boolean;
}

export interface RecommendationItem {
  bus: EnrichedBus;
  originStopName: string;
  destinationStopName: string;
  estimatedArrivalMin: number;
  estimatedTravelMin: number;
  suitabilityScore: number;
  reason: string;
  isLessCrowdedAlternative: boolean;
}

export interface DemandSlot {
  hourLabel: string;
  hour: number;
  predictedDemandIndex: number;
  estimatedPassengersPerHour: number;
  level: CrowdLevel;
  recommendedFrequencyMin: number;
}

export interface RouteDemandSummary {
  routeId: string;
  routeNumber: string;
  routeName: string;
  corridor: string;
  peakHour: string;
  peakDemandIndex: number;
  avgDemandIndex: number;
  dailyEstimatedRiders: number;
  slots: DemandSlot[];
}

export interface CommuteAdvice {
  summary: string;
  recommendedAction: string;
  alternativeTip: string;
  confidenceNote: string;
}

export interface AdminBriefing {
  executiveSummary: string;
  fleetReallocationActions: string[];
  reportIntegrityNotes: string;
}
