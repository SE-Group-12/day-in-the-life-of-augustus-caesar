/**
 * @fileoverview Scopes requests to pseudonymous visitors and removes expired visitor data.
 */
import { AsyncLocalStorage } from 'node:async_hooks'
import { createHash } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { VISITOR_RETENTION_DAYS, VISITORS_DIR } from '../config.js'

// Each browser keeps its own story (R-SEC-09, R-SEC-13). The page makes up a long random visitor
// id the first time it opens and sends it with every request in the X-Visitor-Id header. The
// server keeps that browser's chats and progress in a folder of its own, so one visitor can't
// read, change or delete another's. There are still no accounts and nothing personal is asked for.
//
// The folder is named after a hash of the id, not the id itself, so someone who could see the
// folder names still couldn't use them to act as that visitor.

export const VISITOR_HEADER = 'x-visitor-id'

// The request being handled, so the file helpers know whose folder to use without every function
// having to pass it along
const current = new AsyncLocalStorage()

// Long and random enough that it can't be guessed (the page sends 32 hex characters)
export function isValidVisitorToken(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(value)
}

// The name of a visitor's folder
export function visitorKey(token) {
  return createHash('sha256').update(token).digest('hex').slice(0, 32)
}

export function isValidVisitorKey(value) {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value)
}

// Run fn as the given visitor (used by the staff page, which works on any visitor's chats)
export function runAsVisitor(key, fn) {
  return current.run({ key }, fn)
}

export function currentVisitorDir() {
  const store = current.getStore()
  if (!store) throw new Error('No visitor for this request')
  return path.join(VISITORS_DIR, store.key)
}

export const chatHistoryDir = () => path.join(currentVisitorDir(), 'chat-history')
export const playerDir = () => path.join(currentVisitorDir(), 'players')

// Middleware: every request about a story must say whose it is
export function requireVisitor(req, res, next) {
  const token = req.get(VISITOR_HEADER)
  if (!isValidVisitorToken(token)) {
    return res.status(400).json({ error: 'Missing or invalid visitor id. Please reload the page.' })
  }
  return runAsVisitor(visitorKey(token), () => next())
}

// Every visitor folder, for the staff page
export async function listVisitorKeys() {
  try {
    const entries = await fs.readdir(VISITORS_DIR, { withFileTypes: true })
    return entries.filter((entry) => entry.isDirectory() && isValidVisitorKey(entry.name)).map((e) => e.name)
  } catch (err) {
    if (err.code === 'ENOENT') return []
    throw err
  }
}

// When anything in a folder last changed
async function lastChanged(dir) {
  let newest = (await fs.stat(dir)).mtimeMs
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    newest = Math.max(newest, entry.isDirectory() ? await lastChanged(full) : (await fs.stat(full)).mtimeMs)
  }
  return newest
}

// Delete the stories of visitors who haven't been back for VISITOR_RETENTION_DAYS, so
// conversations aren't kept for longer than they're needed (R-SEC-03)
export async function removeOldVisitors(now = Date.now()) {
  const cutoff = now - VISITOR_RETENTION_DAYS * 24 * 60 * 60 * 1000
  let removed = 0
  for (const key of await listVisitorKeys()) {
    const dir = path.join(VISITORS_DIR, key)
    try {
      if ((await lastChanged(dir)) < cutoff) {
        await fs.rm(dir, { recursive: true, force: true })
        removed += 1
      }
    } catch (err) {
      console.error(`Could not check visitor folder ${key}:`, err.message)
    }
  }
  return removed
}
