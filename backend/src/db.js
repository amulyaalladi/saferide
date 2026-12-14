import mysql from 'mysql2/promise'
import { config } from './config.js'

export const pool = mysql.createPool({
  ...config.db,
  connectionLimit: 10,
  waitForConnections: true,
  dateStrings: true, // DATE columns come back as 'YYYY-MM-DD'
  charset: 'utf8mb4',
})

/** Run a parameterized query on the pool or a transaction connection. Returns rows / result. */
export async function run(conn, sql, params = []) {
  const [rows] = await conn.query(sql, params)
  return rows
}

export const query = (sql, params) => run(pool, sql, params)

/** Run `fn(conn)` inside a transaction. */
export async function tx(fn) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const result = await fn(conn)
    await conn.commit()
    return result
  } catch (err) {
    await conn.rollback()
    throw err
  } finally {
    conn.release()
  }
}
