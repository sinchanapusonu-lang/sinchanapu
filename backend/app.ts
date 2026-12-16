import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { env } from './config/env.ts';
import { getDashboard } from './controllers/projectController.ts';
import { listStudentsDirectory } from './controllers/teamController.ts';
import { authenticate } from './middleware/auth.ts';
import adminRoutes from './routes/adminRoutes.ts';
import authRoutes from './routes/authRoutes.ts';
import documentRoutes from './routes/documentRoutes.ts';
import facultyRoutes from './routes/facultyRoutes.ts';
import feedbackRoutes from './routes/feedbackRoutes.ts';
import projectRoutes from './routes/projectRoutes.ts';
import { asyncHandler } from './utils/asyncHandler.ts';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
  ]);
  if (env.appUrl) {
    try {
      allowedOrigins.add(new URL(env.appUrl).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
      let sameHost = false;
      try {
        sameHost = Boolean(requestHost && new URL(origin).host === requestHost);
      } catch {
        sameHost = false;
      }

      if (sameHost || allowedOrigins.has(origin)) {
        callback(null, { origin: true, credentials: true });
        return;
      }

      callback(null, { origin: false });
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRoutes);
  app.get('/api/dashboard', authenticate, asyncHandler(getDashboard));
  app.get('/api/students/directory', authenticate, asyncHandler(listStudentsDirectory));
  app.use('/api/projects', projectRoutes);
  app.use('/api/documents', documentRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/faculty', facultyRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'File exceeds the 20 MB maximum upload size.'
          : err.message;
      res.status(400).json({ error: msg });
      return;
    }

    const status =
      typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    const message =
      err instanceof Error
        ? err.message
        : 'An unexpected server error occurred.';

    if (status >= 500) {
      console.error('[API Error]', err);
    }
    res.status(status).json({ error: status >= 500 ? 'Internal server error.' : message });
  });

  return app;
}
