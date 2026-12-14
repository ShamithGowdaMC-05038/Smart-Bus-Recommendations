import mongoose, { Schema, type Document } from 'mongoose';
import type {
  BusStatus,
  BusType,
  CommutePreference,
  ReportStatus,
  ReportType,
  UserRole,
} from '../types/domain';

export interface IUserDoc extends Document {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: 'active' | 'suspended';
  assignedBusId?: string | null;
  commutePreference: CommutePreference;
  favoriteRouteIds: string[];
  createdAt: Date;
}

const UserSchema = new Schema<IUserDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['passenger', 'driver', 'admin'], default: 'passenger' },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    assignedBusId: { type: String, default: null },
    commutePreference: {
      type: String,
      enum: ['less_crowded', 'fastest', 'balanced'],
      default: 'balanced',
    },
    favoriteRouteIds: { type: [String], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

export interface IStopDoc extends Document {
  id: string;
  code: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  shelterType: 'TTMC Hub' | 'Smart Shelter' | 'Standard Stop';
  isDemoData: boolean;
}

const StopSchema = new Schema<IStopDoc>({
  id: { type: String, required: true, unique: true, index: true },
  code: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  area: { type: String, required: true, trim: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  shelterType: {
    type: String,
    enum: ['TTMC Hub', 'Smart Shelter', 'Standard Stop'],
    default: 'Standard Stop',
  },
  isDemoData: { type: Boolean, default: true },
});

export interface IRouteDoc extends Document {
  id: string;
  routeNumber: string;
  name: string;
  origin: string;
  destination: string;
  stopIds: string[];
  distanceKm: number;
  estimatedDurationMin: number;
  frequencyMin: number;
  fareRangeInr: string;
  corridor: string;
  active: boolean;
  isDemoData: boolean;
}

const RouteSchema = new Schema<IRouteDoc>({
  id: { type: String, required: true, unique: true, index: true },
  routeNumber: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  origin: { type: String, required: true, trim: true },
  destination: { type: String, required: true, trim: true },
  stopIds: { type: [String], required: true },
  distanceKm: { type: Number, required: true },
  estimatedDurationMin: { type: Number, required: true },
  frequencyMin: { type: Number, required: true },
  fareRangeInr: { type: String, required: true },
  corridor: { type: String, required: true },
  active: { type: Boolean, default: true },
  isDemoData: { type: Boolean, default: true },
});

export interface IBusDoc extends Document {
  id: string;
  registrationNumber: string;
  fleetCode: string;
  routeId: string;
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
  cameraTelemetry: {
    sensorId: string;
    mode: 'privacy_preserving_edge_counter';
    facialRecognitionEnabled: false;
    piiStored: false;
    boardedCount: number;
    alightedCount: number;
    estimatedOnboard: number;
    lastSyncedAt: string;
    isSimulated: true;
  };
  lastUpdatedAt: string;
  isDemoData: boolean;
}

const BusSchema = new Schema<IBusDoc>({
  id: { type: String, required: true, unique: true, index: true },
  registrationNumber: { type: String, required: true, unique: true, trim: true },
  fleetCode: { type: String, required: true, trim: true },
  routeId: { type: String, required: true, index: true },
  busType: {
    type: String,
    enum: ['Vayu Vajra AC', 'Vajra AC', 'Electric Non-AC', 'Ordinary'],
    required: true,
  },
  capacity: { type: Number, required: true, min: 20, max: 120 },
  currentLat: { type: Number, required: true },
  currentLng: { type: Number, required: true },
  currentStopIndex: { type: Number, default: 0 },
  speedKmh: { type: Number, default: 24 },
  status: {
    type: String,
    enum: ['in_service', 'delayed', 'breakdown', 'depot'],
    default: 'in_service',
  },
  delayMinutes: { type: Number, default: 0 },
  baselineOccupancyPct: { type: Number, default: 45, min: 0, max: 100 },
  driverName: { type: String, default: 'Unassigned' },
  cameraTelemetry: {
    sensorId: { type: String, required: true },
    mode: { type: String, default: 'privacy_preserving_edge_counter' },
    facialRecognitionEnabled: { type: Boolean, default: false },
    piiStored: { type: Boolean, default: false },
    boardedCount: { type: Number, default: 0 },
    alightedCount: { type: Number, default: 0 },
    estimatedOnboard: { type: Number, default: 0 },
    lastSyncedAt: { type: String, required: true },
    isSimulated: { type: Boolean, default: true },
  },
  lastUpdatedAt: { type: String, required: true },
  isDemoData: { type: Boolean, default: true },
});

export interface IReportDoc extends Document {
  id: string;
  userId: string;
  userName: string;
  busId: string;
  routeId: string;
  reportType: ReportType;
  description: string;
  status: ReportStatus;
  suspiciousReason?: string | null;
  createdAt: Date;
  isDemoData: boolean;
}

const ReportSchema = new Schema<IReportDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    busId: { type: String, required: true, index: true },
    routeId: { type: String, required: true, index: true },
    reportType: {
      type: String,
      enum: [
        'low_crowd',
        'moderate_crowd',
        'high_crowd',
        'very_high_crowd',
        'bus_delay',
        'bus_breakdown',
        'route_disruption',
      ],
      required: true,
    },
    description: { type: String, default: '', maxlength: 500 },
    status: {
      type: String,
      enum: ['active', 'verified', 'flagged_suspicious', 'resolved'],
      default: 'active',
    },
    suspiciousReason: { type: String, default: null },
    isDemoData: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export interface INotificationDoc extends Document {
  id: string;
  title: string;
  message: string;
  category: 'delay' | 'crowd' | 'disruption' | 'recommendation' | 'system';
  routeId?: string | null;
  busId?: string | null;
  targetRoles: UserRole[];
  readByUserIds: string[];
  createdAt: Date;
  isDemoData: boolean;
}

const NotificationSchema = new Schema<INotificationDoc>(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    category: {
      type: String,
      enum: ['delay', 'crowd', 'disruption', 'recommendation', 'system'],
      default: 'system',
    },
    routeId: { type: String, default: null },
    busId: { type: String, default: null },
    targetRoles: { type: [String], default: ['passenger', 'driver', 'admin'] },
    readByUserIds: { type: [String], default: [] },
    isDemoData: { type: Boolean, default: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const UserModel = mongoose.models.User || mongoose.model<IUserDoc>('User', UserSchema);
export const StopModel = mongoose.models.Stop || mongoose.model<IStopDoc>('Stop', StopSchema);
export const RouteModel = mongoose.models.Route || mongoose.model<IRouteDoc>('Route', RouteSchema);
export const BusModel = mongoose.models.Bus || mongoose.model<IBusDoc>('Bus', BusSchema);
export const ReportModel = mongoose.models.Report || mongoose.model<IReportDoc>('Report', ReportSchema);
export const NotificationModel =
  mongoose.models.Notification ||
  mongoose.model<INotificationDoc>('Notification', NotificationSchema);
