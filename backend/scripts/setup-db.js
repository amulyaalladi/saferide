// Creates the database and tables, then loads demo data if the database is empty.
//   npm run db:setup          create schema + seed if empty
//   npm run db:reset          drop all tables, recreate, re-seed
import fs from 'node:fs/promises'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { config } from '../src/config.js'

const reset = process.argv.includes('--reset')
const { database, ...server } = config.db
if (!/^\w+$/.test(database)) throw new Error('DB_NAME may only contain letters, numbers and _')

const root = await mysql.createConnection({ ...server, multipleStatements: true })
await root.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
await root.end()

const conn = await mysql.createConnection({ ...server, database, multipleStatements: true })
const { TABLES, seed } = await import('../src/seed.js')

if (reset) {
  await conn.query('SET FOREIGN_KEY_CHECKS = 0')
  for (const t of TABLES) await conn.query(`DROP TABLE IF EXISTS \`${t}\``)
  await conn.query('SET FOREIGN_KEY_CHECKS = 1')
  console.log('Dropped existing tables.')
}

const schema = await fs.readFile(path.join(config.root, 'sql', 'schema.sql'), 'utf8')
await conn.query(schema)
console.log(`Schema ready in database "${database}".`)

const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM users')
if (n === 0) {
  await conn.beginTransaction()
  await seed(conn)
  await conn.commit()
  console.log('Demo data loaded. Logins: admin@saferide.com / admin123, ravi@saferide.com / driver123, priya@parent.com / parent123')
} else {
  console.log(`Database already has ${n} users – seed skipped (use npm run db:reset to start over).`)
}
await conn.end()
// The pool in src/db.js is created on import of seed.js; close it so the script exits.
const { pool } = await import('../src/db.js')
await pool.end()
