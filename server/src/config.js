import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
export const SERVER_DIR = join(here, '..');
export const ROOT_DIR = join(SERVER_DIR, '..');
loadEnv({ path: join(SERVER_DIR, '.env'), quiet: true });

const env = (k, d = '') => (process.env[k] ?? '').trim() || d;

export const config = {
  version: '0.1.0',
  port: Number(env('PORT', '3001')),
  host: env('HOST', '127.0.0.1'),
  geminiKey: env('GEMINI_API_KEY'),
  geminiModel: env('GEMINI_MODEL', 'gemini-3.8-flash'),
  accessToken: env('ACCESS_TOKEN'),
  defaultCity: env('DEFAULT_CITY', 'Afyonkarahisar'),
  timezone: env('TIMEZONE', 'Europe/Istanbul'),
  userName: env('USER_NAME', 'Yusuf'),
  webDist: join(ROOT_DIR, 'web', 'dist'),
};

export const brainMode = () => (config.geminiKey ? 'gemini' : 'demo');
