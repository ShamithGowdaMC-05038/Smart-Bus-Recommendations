import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { connectDatabase, getStorageStatus } from './server/config/db';
import { dataStore } from './server/services/dataStore';
import authRoutes from './server/routes/auth.routes';
import transitRoutes from './server/routes/transit.routes';
import reportsRoutes from './server/routes/reports.routes';
import intelligenceRoutes from './server/routes/intelligence.routes';
import driverRoutes from './server/routes/driver.routes';
import adminRoutes from './server/routes/admin.routes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (compatible with AI Studio preview iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Connect MongoDB Atlas (or fall back gracefully to clearly labelled demo memory dataset)
  await connectDatabase();
  await dataStore.initialize();

  // API Routes
  app.get('/api/health', (_req, res) => {
    res.json({
      service: 'NammaBus API',
      status: 'ok',
      storage: getStorageStatus(),
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/transit', transitRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/intelligence', intelligenceRoutes);
  app.use('/api/driver', driverRoutes);
  app.use('/api/admin', adminRoutes);

  // Unknown API route handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[NammaBus Server Error]', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[NammaBus] Full-stack server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[NammaBus] Fatal startup error:', err);
  process.exit(1);
});
