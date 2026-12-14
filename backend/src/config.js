import crypto from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const env = process.env
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const isProd = env.NODE_ENV === 'production'

let jwtSecret = env.JWT_SECRET
if (!jwtSecret) {
  if (isProd) throw new Error('JWT_SECRET must be set in production')
  jwtSecret = crypto.randomBytes(32).toString('hex')
  console.warn('[config] JWT_SECRET not set – using a random secret. Users will be signed out when the server restarts.')
}

export const config = {
  isProd,
  root: ROOT,
  port: Number(env.PORT) || 4000,
  db: {
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT) || 3306,
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'saferide',
  },
  jwtSecret,
  jwtExpiresIn: env.JWT_EXPIRES_IN || '12h',
  corsOrigins: (env.CORS_ORIGIN || 'http://localhost:5181,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  uploadDir: path.resolve(ROOT, env.UPLOAD_DIR || 'uploads'),
  timezone: env.APP_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone,
  allowDemoReset: env.ALLOW_DEMO_RESET ? env.ALLOW_DEMO_RESET === 'true' : !isProd,
}
