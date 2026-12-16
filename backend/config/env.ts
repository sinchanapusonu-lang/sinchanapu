import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const ephemSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  appUrl: process.env.APP_URL || '',
  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  supabaseStorageBucket: (process.env.SUPABASE_STORAGE_BUCKET || 'project-documents').trim(),
  adminSetupSecret: (process.env.ADMIN_SETUP_SECRET || '').trim(),
  sessionSecret: (process.env.SESSION_SECRET || '').trim() || ephemSecret,
  uploadsDir: path.resolve(process.cwd(), 'uploads'),
  dataDir: path.resolve(process.cwd(), 'data'),
};

export const isSupabaseConfigured = Boolean(
  env.supabaseUrl && env.supabaseAnonKey && env.supabaseServiceRoleKey
);
