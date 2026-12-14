import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { dataStore } from '../services/dataStore';
import { getStorageStatus } from '../config/db';
import { requireAuth, signAuthToken, type AuthenticatedRequest } from '../middleware/auth';
import { asEmail, asEnumValue, asNonEmptyString, asStringArray } from '../middleware/validate';
import type { CommutePreference, UserRecord } from '../types/domain';

const router = Router();

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

router.get('/bootstrap-status', async (_req, res) => {
  const hasAdmin = await dataStore.hasAdminUser();
  const adminPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  res.json({
    hasAdmin,
    adminPasscodeConfigured,
    storage: getStorageStatus(),
  });
});

router.post('/register', async (req, res) => {
  const name = asNonEmptyString(req.body?.name, 80);
  const email = asEmail(req.body?.email);
  const password = asNonEmptyString(req.body?.password, 128);
  const requestedRole = asEnumValue(req.body?.role ?? 'passenger', ['passenger', 'driver'] as const);

  if (!name) {
    res.status(400).json({ error: 'Please provide your full name (max 80 characters).' });
    return;
  }
  if (!email) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!password || password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (!requestedRole) {
    res.status(400).json({ error: 'Self-registration supports Passenger or Driver roles.' });
    return;
  }

  const existing = await dataStore.findUserByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const buses = await dataStore.listBuses();
  const defaultDriverBusId = requestedRole === 'driver' && buses.length > 0 ? buses[0].id : null;

  const newUser: UserRecord = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    passwordHash,
    role: requestedRole,
    status: 'active',
    assignedBusId: defaultDriverBusId,
    commutePreference: 'balanced',
    favoriteRouteIds: [],
    createdAt: new Date().toISOString(),
  };

  await dataStore.createUser(newUser);
  const safeUser = dataStore.toSafeUser(newUser);
  const token = signAuthToken(safeUser);
  res.status(201).json({ token, user: safeUser });
});

router.post('/login', async (req, res) => {
  const email = asEmail(req.body?.email);
  const password = asNonEmptyString(req.body?.password, 128);

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = await dataStore.findUserByEmail(email);
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.status === 'suspended') {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const safeUser = dataStore.toSafeUser(user);
  const token = signAuthToken(safeUser);
  res.json({ token, user: safeUser });
});

/**
 * First-run Administrator setup/claim route.
 * - If ADMIN_PASSCODE is set in process.env, callers must supply a matching passcode.
 * - Otherwise, allows claiming the initial Administrator account once, then locks.
 */
router.post('/bootstrap-admin', async (req, res) => {
  const name = asNonEmptyString(req.body?.name, 80);
  const email = asEmail(req.body?.email);
  const password = asNonEmptyString(req.body?.password, 128);
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

  if (!name || !email || !password || password.length < 8) {
    res.status(400).json({
      error: 'Valid name, email, and a password of at least 8 characters are required.',
    });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const hasAdmin = await dataStore.hasAdminUser();

  if (envPasscode) {
    if (!passcode || !safeTimingEqual(passcode, envPasscode)) {
      res.status(403).json({ error: 'Invalid administrator setup passcode.' });
      return;
    }
  } else if (hasAdmin) {
    res.status(403).json({
      error: 'An Administrator account has already been claimed. Please sign in with your admin credentials.',
    });
    return;
  }

  const existing = await dataStore.findUserByEmail(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const adminUser: UserRecord = {
    id: `adm-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    passwordHash,
    role: 'admin',
    status: 'active',
    assignedBusId: null,
    commutePreference: 'balanced',
    favoriteRouteIds: [],
    createdAt: new Date().toISOString(),
  };

  await dataStore.createUser(adminUser);
  const safeUser = dataStore.toSafeUser(adminUser);
  const token = signAuthToken(safeUser);
  res.status(201).json({ token, user: safeUser });
});

/**
 * Scoped demonstration session for non-privileged roles (Passenger or Driver)
 * so evaluators can explore transit workflows without hardcoded credentials.
 */
router.post('/demo-session', async (req, res) => {
  const role = asEnumValue(req.body?.role, ['passenger', 'driver'] as const);
  if (!role) {
    res.status(400).json({ error: 'Demo session supports passenger or driver role only.' });
    return;
  }

  const targetId = role === 'passenger' ? 'demo-passenger-1' : 'demo-driver-1';
  const user = await dataStore.findUserById(targetId);
  if (!user) {
    res.status(404).json({ error: 'Demo profile not initialized.' });
    return;
  }

  const safeUser = dataStore.toSafeUser(user);
  const token = signAuthToken(safeUser);
  res.json({ token, user: safeUser, isDemoSession: true });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

router.patch('/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  const userId = req.user!.id;
  const patch: Partial<UserRecord> = {};

  if (req.body?.name !== undefined) {
    const name = asNonEmptyString(req.body.name, 80);
    if (!name) {
      res.status(400).json({ error: 'Name must be between 1 and 80 characters.' });
      return;
    }
    patch.name = name;
  }

  if (req.body?.commutePreference !== undefined) {
    const pref = asEnumValue<CommutePreference>(req.body.commutePreference, [
      'less_crowded',
      'fastest',
      'balanced',
    ]);
    if (!pref) {
      res.status(400).json({ error: 'Invalid commute preference.' });
      return;
    }
    patch.commutePreference = pref;
  }

  if (req.body?.favoriteRouteIds !== undefined) {
    const favs = asStringArray(req.body.favoriteRouteIds, 20);
    if (!favs) {
      res.status(400).json({ error: 'favoriteRouteIds must be an array of route IDs.' });
      return;
    }
    patch.favoriteRouteIds = favs;
  }

  const updated = await dataStore.updateUser(userId, patch);
  if (!updated) {
    res.status(404).json({ error: 'User profile not found.' });
    return;
  }

  res.json({ user: dataStore.toSafeUser(updated) });
});

export default router;
