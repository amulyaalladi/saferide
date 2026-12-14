import { Router } from 'express'
import fs from 'node:fs/promises'
import path from 'node:path'
import { config } from '../config.js'
import { tx } from '../db.js'
import { broadcastChanged } from '../realtime.js'
import { HttpError } from '../lib/util.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { seed } from '../seed.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))

/** Restore the demo dataset. Disabled in production unless ALLOW_DEMO_RESET=true. */
router.post('/reset-demo', async (_req, res) => {
  if (!config.allowDemoReset) throw new HttpError(403, 'Demo reset is disabled on this server')
  await tx(seed)
  const files = await fs.readdir(config.uploadDir).catch(() => [])
  await Promise.all(files.map((f) => fs.unlink(path.join(config.uploadDir, f)).catch(() => {})))
  broadcastChanged()
  res.json({ ok: true })
})

export default router
