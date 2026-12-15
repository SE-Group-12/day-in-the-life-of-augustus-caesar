/**
 * @fileoverview Provides safe path and JSON helpers for dialogue and visitor data files.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { DIALOGUE_DIR } from '../config.js'
import { chatHistoryDir } from './visitor.js'

// Reading and writing the JSON files in data/.

// Only allow simple ids like "chapter-1" or "chat_1", so a request can't reach files outside data/
// with something like "../"
export function isSafeId(value) {
  return typeof value === 'string' && /^[a-z0-9_-]+$/i.test(value)
}

export function getDialoguePath(chapterId) {
  return path.join(DIALOGUE_DIR, `${chapterId}.json`)
}

// Chats belong to the visitor making the request (see visitor.js)
export function getChatFilePath(chapterId, chatId) {
  return path.join(chatHistoryDir(), chapterId, `${chatId}.json`)
}

export function getChapterDir(chapterId) {
  return path.join(chatHistoryDir(), chapterId)
}

export async function readJsonFile(filePath) {
  const raw = await fs.readFile(filePath, 'utf8')
  return JSON.parse(raw)
}

// Save JSON safely: write to a temporary file, then swap it in, so a crash part-way through can
// never leave a half-written file. Files and folders are only readable by the server's own user.
export async function writeJSONFileSecure(filePath, data) {
  const directory = path.dirname(filePath)

  // Create the data directory with restricted permissions.
  await fs.mkdir(directory, {
    recursive: true,
    mode: 0o700,
  })

  // Restrict access to the data directory where supported.
  await fs.chmod(directory, 0o700).catch(() => {})

  const temporaryPath = `${filePath}.${randomUUID()}.tmp`

  try {
    // Write to a temporary file first to reduce the risk of
    // leaving a partially written JSON file.
    await fs.writeFile(temporaryPath, JSON.stringify(data, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
      flag: 'wx',
    })

    await fs.rename(temporaryPath, filePath)

    // Apply restricted permissions to the completed file.
    await fs.chmod(filePath, 0o600).catch(() => {})
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {})
    throw error
  }
}

// A chapter's dialogue file, or null if it doesn't exist
export async function readDialogueOrNull(chapterId) {
  try {
    return await readJsonFile(getDialoguePath(chapterId))
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

// Every saved chat in a chapter (used to rebuild progress from saves made before the shared record)
export async function readChapterChats(chapterId) {
  const chapterDir = getChapterDir(chapterId)
  let names
  try {
    names = (await fs.readdir(chapterDir)).filter((name) => name.endsWith('.json'))
  } catch (err) {
    if (err.code === 'ENOENT') return []
    throw err
  }
  const chats = await Promise.all(
    names.map((name) => readJsonFile(path.join(chapterDir, name)).catch(() => null)),
  )
  return chats.filter(Boolean)
}
