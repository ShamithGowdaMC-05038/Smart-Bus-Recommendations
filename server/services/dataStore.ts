import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { getStorageStatus } from '../config/db';
import {
  BusModel,
  NotificationModel,
  ReportModel,
  RouteModel,
  StopModel,
  UserModel,
} from '../models/index';
import {
  DEMO_BUSES,
  DEMO_NOTIFICATIONS,
  DEMO_REPORTS,
  DEMO_ROUTES,
  DEMO_STOPS,
} from '../data/seedData';
import type {
  BusRecord,
  NotificationRecord,
  ReportRecord,
  RouteRecord,
  SafeUser,
  StopRecord,
  UserRecord,
} from '../types/domain';

class DataStore {
  private users: UserRecord[] = [];
  private stops: StopRecord[] = [];
  private routes: RouteRecord[] = [];
  private buses: BusRecord[] = [];
  private reports: ReportRecord[] = [];
  private notifications: NotificationRecord[] = [];
  private initialized = false;

  private isMongo(): boolean {
    return getStorageStatus().mode === 'mongodb';
  }

  public toSafeUser(user: UserRecord): SafeUser {
    const { passwordHash: _omit, ...safe } = user;
    return safe;
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;

    // Seed non-privileged demonstration profiles (Passenger & Driver) with random unusable hashes
    // so they are accessed exclusively via the explicit demo-session endpoint or real registration.
    const lockedDemoHash = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);

    const demoUsers: UserRecord[] = [
      {
        id: 'demo-passenger-1',
        name: 'Ananya Rao',
        email: 'ananya.commuter@nammabus.demo',
        passwordHash: lockedDemoHash,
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
        passwordHash: lockedDemoHash,
        role: 'driver',
        status: 'active',
        assignedBusId: 'bus-500d-1',
        commutePreference: 'balanced',
        favoriteRouteIds: [],
        createdAt: new Date(Date.now() - 86_400_000 * 30).toISOString(),
      },
    ];

    if (this.isMongo()) {
      const [stopCount, routeCount, busCount, reportCount, notifCount, userCount] = await Promise.all([
        StopModel.countDocuments(),
        RouteModel.countDocuments(),
        BusModel.countDocuments(),
        ReportModel.countDocuments(),
        NotificationModel.countDocuments(),
        UserModel.countDocuments(),
      ]);

      if (stopCount === 0) await StopModel.insertMany(DEMO_STOPS);
      if (routeCount === 0) await RouteModel.insertMany(DEMO_ROUTES);
      if (busCount === 0) await BusModel.insertMany(DEMO_BUSES);
      if (reportCount === 0) await ReportModel.insertMany(DEMO_REPORTS);
      if (notifCount === 0) await NotificationModel.insertMany(DEMO_NOTIFICATIONS);
      if (userCount === 0) await UserModel.insertMany(demoUsers);
    } else {
      this.stops = structuredClone(DEMO_STOPS);
      this.routes = structuredClone(DEMO_ROUTES);
      this.buses = structuredClone(DEMO_BUSES);
      this.reports = structuredClone(DEMO_REPORTS);
      this.notifications = structuredClone(DEMO_NOTIFICATIONS);
      this.users = structuredClone(demoUsers);
    }

    this.initialized = true;
  }

  // ---- USERS ----
  async listUsers(): Promise<UserRecord[]> {
    if (this.isMongo()) {
      const docs = await UserModel.find().lean();
      return docs.map((d: any) => ({
        id: d.id,
        name: d.name,
        email: d.email,
        passwordHash: d.passwordHash,
        role: d.role,
        status: d.status,
        assignedBusId: d.assignedBusId ?? null,
        commutePreference: d.commutePreference ?? 'balanced',
        favoriteRouteIds: d.favoriteRouteIds ?? [],
        createdAt: new Date(d.createdAt).toISOString(),
      }));
    }
    return [...this.users];
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (this.isMongo()) {
      const d: any = await UserModel.findOne({ email: normalized }).lean();
      if (!d) return null;
      return {
        id: d.id,
        name: d.name,
        email: d.email,
        passwordHash: d.passwordHash,
        role: d.role,
        status: d.status,
        assignedBusId: d.assignedBusId ?? null,
        commutePreference: d.commutePreference ?? 'balanced',
        favoriteRouteIds: d.favoriteRouteIds ?? [],
        createdAt: new Date(d.createdAt).toISOString(),
      };
    }
    return this.users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    if (this.isMongo()) {
      const d: any = await UserModel.findOne({ id }).lean();
      if (!d) return null;
      return {
        id: d.id,
        name: d.name,
        email: d.email,
        passwordHash: d.passwordHash,
        role: d.role,
        status: d.status,
        assignedBusId: d.assignedBusId ?? null,
        commutePreference: d.commutePreference ?? 'balanced',
        favoriteRouteIds: d.favoriteRouteIds ?? [],
        createdAt: new Date(d.createdAt).toISOString(),
      };
    }
    return this.users.find((u) => u.id === id) ?? null;
  }

  async hasAdminUser(): Promise<boolean> {
    if (this.isMongo()) {
      const count = await UserModel.countDocuments({ role: 'admin' });
      return count > 0;
    }
    return this.users.some((u) => u.role === 'admin');
  }

  async createUser(user: UserRecord): Promise<UserRecord> {
    if (this.isMongo()) {
      await UserModel.create(user);
      return user;
    }
    this.users.push(user);
    return user;
  }

  async updateUser(id: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    if (this.isMongo()) {
      const d: any = await UserModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      if (!d) return null;
      return {
        id: d.id,
        name: d.name,
        email: d.email,
        passwordHash: d.passwordHash,
        role: d.role,
        status: d.status,
        assignedBusId: d.assignedBusId ?? null,
        commutePreference: d.commutePreference ?? 'balanced',
        favoriteRouteIds: d.favoriteRouteIds ?? [],
        createdAt: new Date(d.createdAt).toISOString(),
      };
    }
    const idx = this.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    this.users[idx] = { ...this.users[idx], ...patch };
    return this.users[idx];
  }

  // ---- STOPS ----
  async listStops(): Promise<StopRecord[]> {
    if (this.isMongo()) {
      const docs = await StopModel.find().lean();
      return docs.map((d: any) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        area: d.area,
        lat: d.lat,
        lng: d.lng,
        shelterType: d.shelterType,
        isDemoData: Boolean(d.isDemoData),
      }));
    }
    return [...this.stops];
  }

  async createStop(stop: StopRecord): Promise<StopRecord> {
    if (this.isMongo()) {
      await StopModel.create(stop);
      return stop;
    }
    this.stops.push(stop);
    return stop;
  }

  async updateStop(id: string, patch: Partial<StopRecord>): Promise<StopRecord | null> {
    if (this.isMongo()) {
      const d: any = await StopModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return d
        ? {
            id: d.id,
            code: d.code,
            name: d.name,
            area: d.area,
            lat: d.lat,
            lng: d.lng,
            shelterType: d.shelterType,
            isDemoData: Boolean(d.isDemoData),
          }
        : null;
    }
    const idx = this.stops.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    this.stops[idx] = { ...this.stops[idx], ...patch };
    return this.stops[idx];
  }

  async deleteStop(id: string): Promise<boolean> {
    if (this.isMongo()) {
      const res = await StopModel.deleteOne({ id });
      return res.deletedCount > 0;
    }
    const prev = this.stops.length;
    this.stops = this.stops.filter((s) => s.id !== id);
    return this.stops.length < prev;
  }

  // ---- ROUTES ----
  async listRoutes(): Promise<RouteRecord[]> {
    if (this.isMongo()) {
      const docs = await RouteModel.find().lean();
      return docs.map((d: any) => ({
        id: d.id,
        routeNumber: d.routeNumber,
        name: d.name,
        origin: d.origin,
        destination: d.destination,
        stopIds: d.stopIds,
        distanceKm: d.distanceKm,
        estimatedDurationMin: d.estimatedDurationMin,
        frequencyMin: d.frequencyMin,
        fareRangeInr: d.fareRangeInr,
        corridor: d.corridor,
        active: Boolean(d.active),
        isDemoData: Boolean(d.isDemoData),
      }));
    }
    return [...this.routes];
  }

  async findRouteById(id: string): Promise<RouteRecord | null> {
    if (this.isMongo()) {
      const d: any = await RouteModel.findOne({ id }).lean();
      if (!d) return null;
      return {
        id: d.id,
        routeNumber: d.routeNumber,
        name: d.name,
        origin: d.origin,
        destination: d.destination,
        stopIds: d.stopIds,
        distanceKm: d.distanceKm,
        estimatedDurationMin: d.estimatedDurationMin,
        frequencyMin: d.frequencyMin,
        fareRangeInr: d.fareRangeInr,
        corridor: d.corridor,
        active: Boolean(d.active),
        isDemoData: Boolean(d.isDemoData),
      };
    }
    return this.routes.find((r) => r.id === id) ?? null;
  }

  async createRoute(route: RouteRecord): Promise<RouteRecord> {
    if (this.isMongo()) {
      await RouteModel.create(route);
      return route;
    }
    this.routes.push(route);
    return route;
  }

  async updateRoute(id: string, patch: Partial<RouteRecord>): Promise<RouteRecord | null> {
    if (this.isMongo()) {
      const d: any = await RouteModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return d
        ? {
            id: d.id,
            routeNumber: d.routeNumber,
            name: d.name,
            origin: d.origin,
            destination: d.destination,
            stopIds: d.stopIds,
            distanceKm: d.distanceKm,
            estimatedDurationMin: d.estimatedDurationMin,
            frequencyMin: d.frequencyMin,
            fareRangeInr: d.fareRangeInr,
            corridor: d.corridor,
            active: Boolean(d.active),
            isDemoData: Boolean(d.isDemoData),
          }
        : null;
    }
    const idx = this.routes.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    this.routes[idx] = { ...this.routes[idx], ...patch };
    return this.routes[idx];
  }

  async deleteRoute(id: string): Promise<boolean> {
    if (this.isMongo()) {
      const res = await RouteModel.deleteOne({ id });
      return res.deletedCount > 0;
    }
    const prev = this.routes.length;
    this.routes = this.routes.filter((r) => r.id !== id);
    return this.routes.length < prev;
  }

  // ---- BUSES ----
  async listBuses(): Promise<BusRecord[]> {
    if (this.isMongo()) {
      const docs = await BusModel.find().lean();
      return docs.map((d: any) => ({
        id: d.id,
        registrationNumber: d.registrationNumber,
        fleetCode: d.fleetCode,
        routeId: d.routeId,
        busType: d.busType,
        capacity: d.capacity,
        currentLat: d.currentLat,
        currentLng: d.currentLng,
        currentStopIndex: d.currentStopIndex,
        speedKmh: d.speedKmh,
        status: d.status,
        delayMinutes: d.delayMinutes,
        baselineOccupancyPct: d.baselineOccupancyPct,
        driverName: d.driverName,
        cameraTelemetry: d.cameraTelemetry,
        lastUpdatedAt: d.lastUpdatedAt,
        isDemoData: Boolean(d.isDemoData),
      }));
    }
    return [...this.buses];
  }

  async findBusById(id: string): Promise<BusRecord | null> {
    if (this.isMongo()) {
      const d: any = await BusModel.findOne({ id }).lean();
      if (!d) return null;
      return {
        id: d.id,
        registrationNumber: d.registrationNumber,
        fleetCode: d.fleetCode,
        routeId: d.routeId,
        busType: d.busType,
        capacity: d.capacity,
        currentLat: d.currentLat,
        currentLng: d.currentLng,
        currentStopIndex: d.currentStopIndex,
        speedKmh: d.speedKmh,
        status: d.status,
        delayMinutes: d.delayMinutes,
        baselineOccupancyPct: d.baselineOccupancyPct,
        driverName: d.driverName,
        cameraTelemetry: d.cameraTelemetry,
        lastUpdatedAt: d.lastUpdatedAt,
        isDemoData: Boolean(d.isDemoData),
      };
    }
    return this.buses.find((b) => b.id === id) ?? null;
  }

  async createBus(bus: BusRecord): Promise<BusRecord> {
    if (this.isMongo()) {
      await BusModel.create(bus);
      return bus;
    }
    this.buses.push(bus);
    return bus;
  }

  async updateBus(id: string, patch: Partial<BusRecord>): Promise<BusRecord | null> {
    if (this.isMongo()) {
      const d: any = await BusModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return d
        ? {
            id: d.id,
            registrationNumber: d.registrationNumber,
            fleetCode: d.fleetCode,
            routeId: d.routeId,
            busType: d.busType,
            capacity: d.capacity,
            currentLat: d.currentLat,
            currentLng: d.currentLng,
            currentStopIndex: d.currentStopIndex,
            speedKmh: d.speedKmh,
            status: d.status,
            delayMinutes: d.delayMinutes,
            baselineOccupancyPct: d.baselineOccupancyPct,
            driverName: d.driverName,
            cameraTelemetry: d.cameraTelemetry,
            lastUpdatedAt: d.lastUpdatedAt,
            isDemoData: Boolean(d.isDemoData),
          }
        : null;
    }
    const idx = this.buses.findIndex((b) => b.id === id);
    if (idx === -1) return null;
    this.buses[idx] = { ...this.buses[idx], ...patch };
    return this.buses[idx];
  }

  async deleteBus(id: string): Promise<boolean> {
    if (this.isMongo()) {
      const res = await BusModel.deleteOne({ id });
      return res.deletedCount > 0;
    }
    const prev = this.buses.length;
    this.buses = this.buses.filter((b) => b.id !== id);
    return this.buses.length < prev;
  }

  // ---- REPORTS ----
  async listReports(): Promise<ReportRecord[]> {
    if (this.isMongo()) {
      const docs = await ReportModel.find().sort({ createdAt: -1 }).lean();
      return docs.map((d: any) => ({
        id: d.id,
        userId: d.userId,
        userName: d.userName,
        busId: d.busId,
        routeId: d.routeId,
        reportType: d.reportType,
        description: d.description,
        status: d.status,
        suspiciousReason: d.suspiciousReason ?? null,
        createdAt: new Date(d.createdAt).toISOString(),
        isDemoData: Boolean(d.isDemoData),
      }));
    }
    return [...this.reports].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async createReport(report: ReportRecord): Promise<ReportRecord> {
    if (this.isMongo()) {
      await ReportModel.create(report);
      return report;
    }
    this.reports.unshift(report);
    return report;
  }

  async updateReport(id: string, patch: Partial<ReportRecord>): Promise<ReportRecord | null> {
    if (this.isMongo()) {
      const d: any = await ReportModel.findOneAndUpdate({ id }, { $set: patch }, { new: true }).lean();
      return d
        ? {
            id: d.id,
            userId: d.userId,
            userName: d.userName,
            busId: d.busId,
            routeId: d.routeId,
            reportType: d.reportType,
            description: d.description,
            status: d.status,
            suspiciousReason: d.suspiciousReason ?? null,
            createdAt: new Date(d.createdAt).toISOString(),
            isDemoData: Boolean(d.isDemoData),
          }
        : null;
    }
    const idx = this.reports.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    this.reports[idx] = { ...this.reports[idx], ...patch };
    return this.reports[idx];
  }

  // ---- NOTIFICATIONS ----
  async listNotifications(): Promise<NotificationRecord[]> {
    if (this.isMongo()) {
      const docs = await NotificationModel.find().sort({ createdAt: -1 }).lean();
      return docs.map((d: any) => ({
        id: d.id,
        title: d.title,
        message: d.message,
        category: d.category,
        routeId: d.routeId ?? null,
        busId: d.busId ?? null,
        targetRoles: d.targetRoles ?? ['passenger', 'driver', 'admin'],
        readByUserIds: d.readByUserIds ?? [],
        createdAt: new Date(d.createdAt).toISOString(),
        isDemoData: Boolean(d.isDemoData),
      }));
    }
    return [...this.notifications].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async createNotification(notification: NotificationRecord): Promise<NotificationRecord> {
    if (this.isMongo()) {
      await NotificationModel.create(notification);
      return notification;
    }
    this.notifications.unshift(notification);
    return notification;
  }

  async markNotificationRead(id: string, userId: string): Promise<NotificationRecord | null> {
    if (this.isMongo()) {
      const d: any = await NotificationModel.findOneAndUpdate(
        { id },
        { $addToSet: { readByUserIds: userId } },
        { new: true }
      ).lean();
      return d
        ? {
            id: d.id,
            title: d.title,
            message: d.message,
            category: d.category,
            routeId: d.routeId ?? null,
            busId: d.busId ?? null,
            targetRoles: d.targetRoles ?? ['passenger', 'driver', 'admin'],
            readByUserIds: d.readByUserIds ?? [],
            createdAt: new Date(d.createdAt).toISOString(),
            isDemoData: Boolean(d.isDemoData),
          }
        : null;
    }
    const idx = this.notifications.findIndex((n) => n.id === id);
    if (idx === -1) return null;
    if (!this.notifications[idx].readByUserIds.includes(userId)) {
      this.notifications[idx].readByUserIds.push(userId);
    }
    return this.notifications[idx];
  }
}

export const dataStore = new DataStore();
