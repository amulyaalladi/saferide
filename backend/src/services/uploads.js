import fs from 'node:fs/promises'
import path from 'node:path'
import { config } from '../config.js'
import { HttpError, uid } from '../lib/util.js'

const MAX_BYTES = 3 * 1024 * 1024
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

await fs.mkdir(config.uploadDir, { recursive: true })

/** Save a base64 data URL to disk and return its public URL (/uploads/<file>). */
export async function saveDataUrl(dataUrl, prefix = 'img') {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl ?? ''))
  if (!m) throw new HttpError(400, 'Images must be JPEG, PNG or WebP')
  const buf = Buffer.from(m[2], 'base64')
  if (buf.length > MAX_BYTES) throw new HttpError(413, 'Image is larger than 3 MB')
  // Check magic bytes so a renamed file can't pass as an image.
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8
  const isPng = buf.subarray(0, 4).toString('hex') === '89504e47'
  const isWebp = buf.subarray(8, 12).toString('ascii') === 'WEBP'
  if (!isJpeg && !isPng && !isWebp) throw new HttpError(400, 'File content is not a valid image')
  const file = `${uid(prefix)}.${TYPES[m[1]]}`
  await fs.writeFile(path.join(config.uploadDir, file), buf)
  return `/uploads/${file}`
}

export async function deleteUpload(url) {
  if (!url?.startsWith('/uploads/')) return
  const file = path.basename(url)
  await fs.unlink(path.join(config.uploadDir, file)).catch(() => {})
}

/**
 * Normalize a photo field from the client:
 * data URL -> new file, existing /uploads URL -> keep, null/'' -> none.
 */
export async function resolvePhoto(value, current) {
  if (!value) return null
  if (value === current) return current
  if (String(value).startsWith('data:')) return saveDataUrl(value, 'photo')
  throw new HttpError(400, 'Invalid photo')
}
