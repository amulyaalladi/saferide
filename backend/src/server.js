import { createApp } from './app.js'
import { config } from './config.js'
import { pool, query } from './db.js'

const STALE_TRIP_MS = 2 * 60 * 1000

try {
  await pool.query('SELECT 1')
} catch (err) {
  console.error(`\n[db] Cannot connect to MySQL at ${config.db.host}:${config.db.port} as "${config.db.user}" (${err.code ?? err.message}).`)
  console.error('     Check DB_* values in backend/.env, then run: npm run db:setup\n')
  process.exit(1)
}

const server = createApp().listen(config.port, () => {
  console.log(`SafeRide API listening on http://localhost:${config.port}  (db: ${config.db.database}, tz: ${config.timezone})`)
})

// A driver who closes the app mid-trip stops sending positions; mark those buses offline.
setInterval(() => {
  query('UPDATE tracking SET active = 0 WHERE active = 1 AND updated_at < ?', [Date.now() - STALE_TRIP_MS]).catch((e) => console.error('[tracking]', e.message))
}, 30000).unref()

const shutdown = () => {
  server.close(() => pool.end().then(() => process.exit(0)))
  setTimeout(() => process.exit(0), 3000).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
