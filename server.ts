import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApp } from './backend/app.ts';
import { env, isSupabaseConfigured } from './backend/config/env.ts';
import { getSqliteDb } from './backend/config/sqlite.ts';

async function startServer() {
  if (!isSupabaseConfigured) {
    getSqliteDb();
  }

  const app = createApp();

  if (env.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(
      `Student Project Management Platform listening on http://0.0.0.0:${env.port} (${
        isSupabaseConfigured ? 'Supabase' : 'Local SQLite'
      } mode)`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
