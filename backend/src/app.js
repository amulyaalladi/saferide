import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { config } from './config.js'
import { pool } from './db.js'
import { HttpError } from './lib/util.js'
import authRoutes from './routes/auth.js'
import meRoutes from './routes/me.js'
import userRoutes from './routes/users.js'
import busRoutes from './routes/buses.js'
import studentRoutes from './routes/students.js'
import adminRoutes from './routes/admin.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 1)

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
  app.use(cors({ origin: config.corsOrigins }))
  // Bus photos arrive as base64 data URLs (already compressed by the client).
  app.use(express.json({ limit: '15mb' }))

  app.use('/uploads', express.static(config.uploadDir, { maxAge: '7d', fallthrough: false }))

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1')
    res.json({ ok: true, time: Date.now() })
  })

  app.use('/api/auth', authRoutes)
  app.use('/api', meRoutes)
  app.use('/api/users', userRoutes)
  app.use('/api/buses', busRoutes)
  app.use('/api/students', studentRoutes)
  app.use('/api/admin', adminRoutes)

  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found')))

  // Express 5 forwards rejected promises from async handlers here.
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Upload is too large' })
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' })
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That record already exists' })
    if (err.status === 404 && err.expose) return res.status(404).json({ error: 'Not found' }) // static files
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message, code: err.code })
    console.error(err)
    res.status(500).json({ error: 'Something went wrong on the server' })
  })

  return app
}
