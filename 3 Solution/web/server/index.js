import 'dotenv/config';
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import {
    securityHeaders,
    corsMiddleware,
    requestSizeLimit,
} from './middleware/security.js';

import { apiLimiter } from './middleware/rateLimiter.js';
import { validateChatMessage } from './middleware/validateRequest.js';
import { errorHandler } from './middleware/errorHandler.js';


const app = express();
const PORT = Number(process.env.PORT) || 3001;

const DATA_DIR = path.resolve('data')
const DIALOGUE_DIR = path.join(DATA_DIR, 'dialogue')
const CHAT_HISTORY_DIR = path.join(DATA_DIR, 'chat-history')
// The player's progress through the whole story: favour, which chapters are open, the questions
// asked in each chapter and the ending. It's one record shared by every saved chat (there are no
// accounts), so starting or deleting a chat never resets favour or unlocks, and a question only
// earns favour once per chapter however many chats it's asked in. The server is the only thing
// that changes it, so it can't be edited from the browser.
const PLAYER_DIR = path.join(DATA_DIR, 'players')
const PLAYER_PATH = path.join(PLAYER_DIR, 'player.json')

// The story's chapters in order, and how many questions complete one. A chapter unlocks once
// the one before it has this many questions asked.
const CHAPTER_IDS = ['chapter-1', 'chapter-2', 'chapter-3', 'chapter-4']
const CHAPTER_LENGTH = 10
// Extra conditions for unlocking a chapter, on top of finishing the one before it
const CHAPTER_REQUIREMENTS = {
  'chapter-3': { minFavour: 50 },
}

// Endings. The story ends after all of the final chapter's questions have been asked, with an
// ending chosen by favour. It also ends early, in exile, if favour sits at 0% for
// ZERO_FAVOUR_LIMIT questions in a row. Ending text lives in data/endings.json.
const ENDINGS_PATH = path.join(DATA_DIR, 'endings.json')
const FINAL_CHAPTER_ID = CHAPTER_IDS.at(-1)
const ZERO_FAVOUR_LIMIT = 5
const LOW_ENDING_BELOW = 20
const HIGH_ENDING_FROM = 80
const STARTING_FAVOUR = 20

const MAX_SAVED_CHATS_PER_CHAPTER = 50


async function pruneOldChats(chapterId, keepChatId) {
  try {
    const chapterDir = path.join(CHAT_HISTORY_DIR, chapterId)
    const entries = await fs.readdir(chapterDir, { withFileTypes: true })
    const jsonFiles = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    if (jsonFiles.length <= MAX_SAVED_CHATS_PER_CHAPTER) return

    const withStats = await Promise.all(
      jsonFiles.map(async (file) => {
        const filePath = path.join(chapterDir, file.name)
        const stat = await fs.stat(filePath)
        return {
          chatId: file.name.replace(/\.json$/, ''),
          filePath,
          mtimeMs: stat.mtimeMs,
        }
      }),
    )

    withStats.sort((a, b) => b.mtimeMs - a.mtimeMs)
    const toRemove = withStats
      .slice(MAX_SAVED_CHATS_PER_CHAPTER)
      .filter((item) => item.chatId !== keepChatId)

    await Promise.all(toRemove.map((item) => fs.rm(item.filePath, { force: true })))
  } catch (err) {
    console.error('pruneOldChats failed:', err)
  }
}

function chooseEnding(favour) {
  if (favour < LOW_ENDING_BELOW) return 'exile'
  if (favour >= HIGH_ENDING_FROM) return 'friend'
  return 'citizen'
}

async function describeEnding(endingId) {
  if (!endingId) return null
  const endings = await readJsonFile(ENDINGS_PATH)
  return { id: endingId, ...endings[endingId] }
}

// Hide the Express version from HTTP responses.
app.disable('x-powered-by');

// Apply security-related HTTP headers.
app.use(securityHeaders);

// Restrict browser-based cross-origin requests.
app.use(corsMiddleware);

// Reject excessively large JSON request bodies.
app.use(express.json({
    limit: requestSizeLimit,
    strict: true,
}));

// Limit repeated API requests.
app.use('/api', apiLimiter);

// Only allow simple ids like "chapter-1" or "chat_1", so a request can't reach files outside data/
// with something like "../"
function isSafeId(value) {
  return typeof value === 'string' && /^[a-z0-9_-]+$/i.test(value)
}

function getDialoguePath(chapterId) {
  return path.join(DIALOGUE_DIR, `${chapterId}.json`)
}

function getChatFilePath(chapterId, chatId) {
  return path.join(CHAT_HISTORY_DIR, chapterId, `${chatId}.json`)
}


async function readJsonFile(filePath) {
  const raw = await fs.readFile(filePath, 'utf8')
  return JSON.parse(raw)
}


async function writeJSONFileSecure(filePath, data) {
    const directory = path.dirname(filePath);
    
    // Create the data directory with restricted permissions.
    await fs.mkdir(directory, {
        recursive: true,
        mode: 0o700,
    });

    // Restrict access to the data directory where supported.
    await fs.chmod(directory, 0o700).catch(() => {});

    const temporaryPath = `${filePath}.${randomUUID()}.tmp`;

    try {
        // Write to a temporary file first to reduce the risk of
        // leaving a partially written JSON file.
        await fs.writeFile(
            temporaryPath,
            JSON.stringify(data, null, 2),
            {
                encoding: 'utf8',
                mode: 0o600,
                flag: 'wx',
            },
        );

        await fs.rename(temporaryPath, filePath);

        // Apply restricted permissions to the completed file.
        await fs.chmod(filePath, 0o600).catch(() => {});
    } catch (error) {
        await fs.rm(temporaryPath, { force: true }).catch(() => {});
        throw error;
    }
}


function redactPersonalInformation(message) {
    return message
    
        // Redact email addresses.
        .replace(
            /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
            '[email address removed]',
        )
        
        // Redact UK mobile and landline-style telephone numbers.
        .replace(
            /(?<!\w)(?:\+44\s?|0)(?:\d[\s().-]?){9,10}(?!\w)/g,
            '[telephone number removed]',
        );
}


const countQuestions = (chat) => (chat?.messages || []).filter((message) => message.speaker === 'You').length

async function readDialogueOrNull(chapterId) {
  try {
    return await readJsonFile(getDialoguePath(chapterId))
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

// Every saved chat in a chapter (used to rebuild progress from saves made before the shared record)
async function readChapterChats(chapterId) {
  const chapterDir = path.join(CHAT_HISTORY_DIR, chapterId)
  let names = []
  try {
    names = (await fs.readdir(chapterDir)).filter((name) => name.endsWith('.json'))
  } catch (err) {
    if (err.code === 'ENOENT') return []
    throw err
  }
  const chats = await Promise.all(names.map((name) => readJsonFile(path.join(chapterDir, name)).catch(() => null)))
  return chats.filter(Boolean)
}

// The player's record for one chapter: the topics asked there and how many questions in total
function getChapterRecord(player, chapterId) {
  const record = player?.chapters?.[chapterId]
  return {
    askedTopics: Array.isArray(record?.askedTopics) ? record.askedTopics : [],
    questions: Number(record?.questions) || 0,
  }
}

// What the page needs to show each chapter's progress and which questions are already asked
function describeChapterProgress(player) {
  return Object.fromEntries(CHAPTER_IDS.map((chapterId) => [chapterId, getChapterRecord(player, chapterId)]))
}

// Create the start chat if there is no file saved yet
// startingFavour carries the player's favour over into the chat
function createDefaultChat(chapterId, chatId, dialogue, startingFavour) {
  const introText =
    dialogue?.introSummary ||
    dialogue?.openingLine ||
    'Salve, stranger. I am Augustus, Princeps of Rome. What would you know of my city?'

  return {
    chatId,
    chapterId,
    favour: Number.isFinite(startingFavour) ? Math.min(100, Math.max(0, startingFavour)) : STARTING_FAVOUR,
    updatedAt: new Date().toISOString(),
    messages: [{ speaker: 'Augustus', text: introText, source: 'Historical Introduction' }],
  }
}

// Load the player's progress. If there's no record yet (a new game, or saves from before the
// record was shared by every chat), it's rebuilt from the saved chats so nothing is lost.
async function loadPlayer() {
  try {
    return await readJsonFile(PLAYER_PATH)
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }

  // Older saves kept one player file per chat; the default chat's is the one the page used
  let legacy = null
  try {
    legacy = await readJsonFile(path.join(PLAYER_DIR, 'chat_1.json'))
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }

  const chapters = {}
  let latest = null
  for (const chapterId of CHAPTER_IDS) {
    const dialogue = await readDialogueOrNull(chapterId)
    const chats = await readChapterChats(chapterId)
    const asked = new Set(chats.flatMap((chat) => [...getAskedTopicIds(dialogue, chat.messages)]))
    const questions = chats.reduce((total, chat) => total + countQuestions(chat), 0)
    if (questions > 0) chapters[chapterId] = { askedTopics: [...asked], questions }
    for (const chat of chats) {
      if (!latest || String(chat.updatedAt).localeCompare(String(latest.updatedAt)) > 0) latest = chat
    }
  }

  const favour =
    typeof legacy?.favour === 'number' ? legacy.favour : typeof latest?.favour === 'number' ? latest.favour : STARTING_FAVOUR
  const player = { ...(legacy || {}), favour, chapters }
  delete player.maxChapterIndex
  return player
}

async function savePlayer(player) {
  await writeJSONFileSecure(PLAYER_PATH, player);
}

// The most favour the player could still reach: their favour now, plus the best favour gain from
// every question they haven't asked yet in the given chapters. Used to tell when a favour
// requirement has become impossible to meet.
async function getMaxReachableFavour(player, favour, chapterIndexes) {
  let reachable = favour
  for (const index of chapterIndexes) {
    const chapterId = CHAPTER_IDS[index]
    const dialogue = await readDialogueOrNull(chapterId)
    if (!dialogue) continue
    const asked = new Set(getChapterRecord(player, chapterId).askedTopics)
    for (const topic of dialogue.topics || []) {
      if (asked.has(topic.id)) continue
      const best = Math.max(0, ...Object.values(topic.responses || {}).map((r) => Number(r.favourChange) || 0))
      reachable += best
    }
  }
  return Math.min(100, reachable)
}

// Which chapters the player can enter, worked out from the player's record rather than trusted
// from the page:
// - Chapter I is always open.
// - A chapter opens once the one before it has CHAPTER_LENGTH questions asked and the player meets
//   its CHAPTER_REQUIREMENTS (e.g. 50% favour for Chapter III).
// - If a requirement can no longer be met (not enough favour left to earn in the open chapters),
//   that chapter is skipped: it stays closed, and the chapter after it opens instead, so the
//   story can still reach an ending.
// Unlocks and skips are saved on the player, so they're never lost if favour drops later.
async function getChapterAccess(player) {
  const favour = Number(player?.favour) || 0
  // Saves from before skipping existed only kept the furthest chapter reached
  const legacyMax = Number.isInteger(player?.maxChapterIndex) ? player.maxChapterIndex : 0
  const unlocked = new Set(
    Array.isArray(player?.unlockedChapters)
      ? player.unlockedChapters
      : Array.from({ length: legacyMax + 1 }, (_, index) => index),
  )
  const skipped = new Set(Array.isArray(player?.skippedChapters) ? player.skippedChapters : [])
  unlocked.add(0)

  for (let index = 1; index < CHAPTER_IDS.length; index += 1) {
    if (unlocked.has(index) || skipped.has(index)) continue
    const previous = index - 1
    const previousCleared =
      skipped.has(previous) ||
      (unlocked.has(previous) && getChapterRecord(player, CHAPTER_IDS[previous]).questions >= CHAPTER_LENGTH)
    if (!previousCleared) continue

    const minFavour = CHAPTER_REQUIREMENTS[CHAPTER_IDS[index]]?.minFavour ?? 0
    if (favour >= minFavour) {
      unlocked.add(index)
    } else if ((await getMaxReachableFavour(player, favour, [...unlocked])) < minFavour) {
      skipped.add(index)
    }
  }

  // A skipped chapter that the player somehow qualifies for after all is opened again
  for (const index of skipped) {
    const minFavour = CHAPTER_REQUIREMENTS[CHAPTER_IDS[index]]?.minFavour ?? 0
    if (favour >= minFavour) {
      unlocked.add(index)
      skipped.delete(index)
    }
  }

  return {
    unlockedChapters: [...unlocked].sort((a, b) => a - b),
    skippedChapters: [...skipped].sort((a, b) => a - b),
  }
}

// Determine Augustus' mood based on his favour score
function getMoodBand(favour) {
  if (favour < 20) return 'low'
  if (favour >= 50) return 'high'
  return 'mid'
}

// Clean the user's text
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

// Common words ignored when comparing a typed question to the suggested ones
const STOP_WORDS = new Set([
  'a', 'about', 'all', 'am', 'an', 'and', 'are', 'been', 'but', 'by', 'can', 'did', 'didn', 'do', 'does',
  'for', 'from', 'had', 'has', 'have', 'haven', 'how', 'i', 'in', 'is', 'it', 'just', 'me', 'my', 'of',
  'on', 'or', 'own', 's', 'so', 'than', 't', 'tell', 'that', 'the', 'to', 'was', 'wasn', 'were', 'what',
  'when', 'who', 'why', 'with', 'you', 'your', 're',
])

function contentWords(text) {
  return new Set(tokenize(text).filter((word) => !STOP_WORDS.has(word)))
}

// Find the suggested question a typed message is closest to, if it is close enough.
// e.g. "was Caesar your father" matches "Was Julius Caesar your father?" (2 of its 3 key words,
// including "father", one of that topic's keywords). "Tell me about Julius Caesar" does not, because
// it only shares names, so it goes to the general Caesar topic instead.
function closestSuggestion(dialogue, message) {
  const typed = contentWords(message)
  const topics = Array.isArray(dialogue?.topics) ? dialogue.topics : []
  let best = null
  let bestRatio = 0

  for (const item of dialogue?.suggestedReplies || []) {
    if (typeof item.text !== 'string') continue
    const words = contentWords(item.text)
    if (words.size === 0) continue
    const sharedWords = [...words].filter((word) => typed.has(word))
    const shared = sharedWords.length
    const ratio = shared / words.size
    const topic = topics.find((t) => t.id === item.topicId)
    const topicKeywords = new Set((topic?.keywords || []).map((entry) => entry.word.toLowerCase()))
    const sharesKeyword = sharedWords.some((word) => topicKeywords.has(word))
    if (shared >= 2 && ratio >= 0.6 && sharesKeyword && ratio > bestRatio) {
      best = item
      bestRatio = ratio
    }
  }

  return best
}

const FOLLOW_UP_WORDS = new Set([
  'they',
  'them',
  'their',
  'it',
  'its',
  'that',
  'this',
  'why',
  'how',
  'more',
  'else',
  'again',
  'explain',
  'elaborate',
])

// Track topic counts
function analyzeConversationHistory(dialogue, messages) {
  const topicCounts = new Map()
  let lastTopicId = null

  const recordTopic = (topicId) => {
    if (!topicId || topicId === 'fallback') return
    topicCounts.set(topicId, (topicCounts.get(topicId) || 0) + 1)
    lastTopicId = topicId
  }

  for (const message of messages || []) {
    if (message.topicId) {
      recordTopic(message.topicId)
      continue
    }

    if (message.speaker === 'You') {
      const text = String(message.text || '').trim().toLowerCase()
      const match = (dialogue?.suggestedReplies || []).find(
        (item) => item.text?.toLowerCase() === text,
      )
      if (match?.topicId) {
        recordTopic(match.topicId)
      }
    }
  }

  return { topicCounts, lastTopicId }
}

// Topic ids already covered in this chat. Older messages saved without a topicId are matched by text.
function getAskedTopicIds(dialogue, messages) {
  return new Set(analyzeConversationHistory(dialogue, messages).topicCounts.keys())
}

function isLikelyFollowUp(tokens) {
  if (tokens.length === 0) return false
  if (tokens.length <= 4 && tokens.some((word) => FOLLOW_UP_WORDS.has(word))) {
    return true
  }
  return tokens.some((word) => ['they', 'them', 'their', 'again', 'elaborate'].includes(word))
}

function buildHint(topics, topicCounts) {
  const unasked = topics.filter((topic) => topic.hint && !(topicCounts.get(topic.id) > 0))
  if (unasked.length === 0) return ''

  const picks = [...unasked]
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map((topic) => topic.hint)
  const list =
    picks.length === 1
      ? picks[0]
      : `${picks.slice(0, -1).join(', ')} or ${picks.at(-1)}`
  return ` Perhaps ask me of ${list}.`
}

// Pick the reply Augustus uses and his favour change, based on the weighted keywords, history context, and mood
function resolveReply(dialogue, message, currentFavour, messages = []) {
  const mood = getMoodBand(currentFavour)
  const normalized = message.trim().toLowerCase()
  const tokens = tokenize(message)
  const topics = Array.isArray(dialogue?.topics) ? dialogue.topics : []
  const { topicCounts, lastTopicId } = analyzeConversationHistory(dialogue, messages)

  const isTopicUnlocked = (topic) => {
    const reqs = Array.isArray(topic?.requiresTopics) ? topic.requiresTopics : []
    return reqs.every((reqId) => (topicCounts.get(reqId) || 0) > 0)
  }

  const availableTopics = topics.filter(isTopicUnlocked)

  const suggestedMatch =
    (Array.isArray(dialogue?.suggestedReplies)
      ? dialogue.suggestedReplies.find(
          (item) => typeof item.text === 'string' && item.text.toLowerCase() === normalized,
        )
      : null) || closestSuggestion(dialogue, message)

  let chosenTopic = null

  if (suggestedMatch?.topicId) {
    chosenTopic = availableTopics.find((t) => t.id === suggestedMatch.topicId) || null
  }

  if (!chosenTopic) {
    let bestScore = 0
    const followUpTurn = isLikelyFollowUp(tokens)

    for (const topic of availableTopics) {
      let score = 0
      const keywords = Array.isArray(topic.keywords) ? topic.keywords : []

      for (const entry of keywords) {
        const kw = entry.word.toLowerCase()
        const weight = Number(entry.weight) || 1

        if (kw.includes(' ') ? normalized.includes(kw) : tokens.includes(kw)) {
          score += weight
        }
      }

      if (lastTopicId === topic.id && followUpTurn) {
        score += 2
      }

      const minRequired = Number(topic.minScore) || 1
      if (score >= minRequired && score > bestScore) {
        bestScore = score
        chosenTopic = topic
      }
    }
  }

  const repeatCount = chosenTopic ? topicCounts.get(chosenTopic.id) || 0 : 0
  const responsePool = chosenTopic?.responses || dialogue?.fallbacks || {}

  const selected =
    (repeatCount > 0 && responsePool.repeat) ||
    responsePool[mood] ||
    responsePool.mid || {
      reply: 'An interesting question. In Rome, every answer carries a consequence.',
      favourChange: 0,
      source: 'Roman Historical Records',
    }

  const hint = chosenTopic ? '' : buildHint(availableTopics, topicCounts)

  return {
    topicId: chosenTopic?.id || 'fallback',
    mood,
    // (Repeated questions get their "I have answered this already" note in the chat endpoint)
    speech: `${selected.reply}${hint}`.trim(),
    favourChange: Number(selected.favourChange) || 0,
    source: selected.source || '',
  }
}

// Simple Endpoint to check if the api is working
app.get('/api/health', (req, res) => {
  res.json({ ok: true })
})

// Send the chapter's suggested replies (question text and whether it raises or lowers favour)
app.get('/api/dialogue/:chapterId/suggestions', async (req, res) => {
  const { chapterId } = req.params

  if (!isSafeId(chapterId)) {
    return res.status(400).json({ error: 'Invalid chapterId' })
  }

  try {
    const dialogue = await readJsonFile(getDialoguePath(chapterId))
    const suggestions = Array.isArray(dialogue.suggestedReplies) ? dialogue.suggestedReplies : []
    return res.json({
      openingLine: dialogue.introSummary || dialogue.openingLine || '',
      suggestions: suggestions.map(({ text, tone, topicId }) => ({ text, tone, topicId })),
    })
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.status(404).json({ error: 'Dialogue not found' })
    }
    return res.status(500).json({ error: 'Failed to load suggestions' })
  }
})

// List all chats for each chapter Id
app.get('/api/chats/:chapterId', async (req, res) => {
  const { chapterId } = req.params

  if (!isSafeId(chapterId)) {
    return res.status(400).json({ error: 'Invalid chapterId' })
  }

  try {
    const chapterDir = path.join(CHAT_HISTORY_DIR, chapterId)
    const entries = await fs.readdir(chapterDir, { withFileTypes: true })
    const jsonFiles = entries.filter((entry) => entry.isFile() && entry.name.endsWith('.json'))

    const chats = await Promise.all(
      jsonFiles.map(async (file) => {
        const chat = await readJsonFile(path.join(chapterDir, file.name))
        const firstPlayerMsg = Array.isArray(chat.messages)
          ? chat.messages.find((m) => m.speaker === 'You')
          : null

        return {
          chatId: chat.chatId || file.name.replace(/\.json$/, ''),
          chapterId: chat.chapterId || chapterId,
          title: firstPlayerMsg?.text || 'New conversation',
          favour: typeof chat.favour === 'number' ? chat.favour : STARTING_FAVOUR,
          messageCount: Array.isArray(chat.messages) ? chat.messages.length : 0,
          updatedAt: chat.updatedAt || null,
        }
      }),
    )

    chats.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    return res.json({ chats })
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.json({ chats: [] })
    }
    console.error('GET /api/chats/:chapterId failed:', err)
    return res.status(500).json({ error: 'Failed to list chats' })
  }
})

// Load a saved chapter's chat
app.get('/api/chats/:chapterId/:chatId', async (req, res) => {
  const { chapterId, chatId } = req.params

  if (!isSafeId(chapterId) || !isSafeId(chatId)) {
    return res.status(400).json({ error: 'Invalud chapterId or chatId ' })
  }

  try {
    const chat = await readJsonFile(getChatFilePath(chapterId, chatId))
    return res.json(chat)
  } catch (err) {
    if (err.code === 'ENOENT') {
      return res.status(404).json({ error: 'Chat not found' })
    }
    return res.status(500).json({ error: 'Failed to load chat' })
  }
})

// Restart a chapter's chat by deleting its saved history
app.delete('/api/chats/:chapterId/:chatId', async (req, res) => {
  const { chapterId, chatId } = req.params

  if (!isSafeId(chapterId) || !isSafeId(chatId)) {
    return res.status(400).json({ error: 'Invalid chapterId or chatId' })
  }

  try {
    await fs.rm(getChatFilePath(chapterId, chatId), { force: true })
    return res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/chats failed:', err)
    return res.status(500).json({ error: 'Failed to restart chat' })
  }
})

// Delete all chats for a chapter
app.delete('/api/chats/:chapterId', async (req, res) => {
  const { chapterId } = req.params

  if (!isSafeId(chapterId)) {
    return res.status(400).json({ error: 'Invalid chapterId' })
  }

  try {
    const chapterDir = path.join(CHAT_HISTORY_DIR, chapterId)
    await fs.rm(chapterDir, { recursive: true, force: true })
    return res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/chats/:chapterId failed:', err)
    return res.status(500).json({ error: 'Failed to delete conversations' })
  }
})

// The player's favour and how far they've got, for the page to display. The same for every chat.
// (The :chatId form is kept so older pages still work; it's ignored.)
app.get(['/api/progress', '/api/progress/:chatId'], async (req, res) => {
  try {
    const player = await loadPlayer()
    return res.json({
      favour: player.favour,
      ...(await getChapterAccess(player)),
      chapterProgress: describeChapterProgress(player),
      chapterLength: CHAPTER_LENGTH,
      chapterRequirements: CHAPTER_REQUIREMENTS,
      ending: await describeEnding(player.ending),
    })
  } catch (err) {
    console.error('GET /api/progress failed:', err)
    return res.status(500).json({ error: 'Failed to load progress' })
  }
})

// Restart the whole story: every saved chat in every chapter, and the player's progress, together.
// (There's deliberately no way to reset a single chapter's progress, or its questions could be
// asked again for more favour. Deleting a chat only removes the conversation log.)
app.delete(['/api/progress', '/api/progress/:chatId'], async (req, res) => {
  try {
    let playerFiles = []
    try {
      playerFiles = (await fs.readdir(PLAYER_DIR)).filter((name) => name.endsWith('.json'))
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }
    await Promise.all([
      ...CHAPTER_IDS.map((chapterId) =>
        fs.rm(path.join(CHAT_HISTORY_DIR, chapterId), { recursive: true, force: true }),
      ),
      ...playerFiles.map((name) => fs.rm(path.join(PLAYER_DIR, name), { force: true })),
    ])
    return res.json({ ok: true })
  } catch (err) {
    console.error('DELETE /api/progress failed:', err)
    return res.status(500).json({ error: 'Failed to restart' })
  }
})

// Update the current chat with a new message
app.post('/api/chat', validateChatMessage, async (req, res) => {
  // Favour and chapter unlocks are worked out here, never taken from the request
  const { chapterId = 'chapter-1', chatId = 'chat_1', message } = req.body

  if (!isSafeId(chapterId) || !isSafeId(chatId)) {
    return res.status(400).json({ error: 'Invalid chapterId or chatId' })
  }

  const chapterIndex = CHAPTER_IDS.indexOf(chapterId)
  if (chapterIndex === -1) {
    return res.status(400).json({ error: 'Unknown chapter' })
  }

  try {
    const player = await loadPlayer()
    // Once an ending has been reached the story is over until the player restarts
    if (player.ending) {
      return res.status(403).json({ error: 'The story has ended', ending: await describeEnding(player.ending) })
    }
    if (!(await getChapterAccess(player)).unlockedChapters.includes(chapterIndex)) {
      return res.status(403).json({ error: 'That chapter is still locked' })
    }

    const dialogue = await readDialogueOrNull(chapterId)

    let chat
    const chatFilePath = getChatFilePath(chapterId, chatId)
    try {
      chat = await readJsonFile(chatFilePath)
    } catch (err) {
      if (err.code === 'ENOENT') {
        chat = createDefaultChat(chapterId, chatId, dialogue, player.favour)
      } else {
        throw err
      }
    }

    const cleanMessage = redactPersonalInformation(message);
    const currentFavour = Number(player.favour) || 0
    // Questions already asked in this chapter, in this chat or any other
    const chapterRecord = getChapterRecord(player, chapterId)
    const askedTopicIds = new Set(chapterRecord.askedTopics)
    const resolved = resolveReply(dialogue, cleanMessage, currentFavour, chat.messages)
    const { topicId, source } = resolved
    let { speech, favourChange } = resolved

    // Asking the same thing again gets the same answer, but can't be used to farm (or lose) favour
    const isRepeat = topicId !== 'fallback' && askedTopicIds.has(topicId)
    if (isRepeat) {
      speech = `I have answered this already, but I will indulge you. ${speech}`
      favourChange = 0
    }
    const nextFavour = Math.min(100, Math.max(0, currentFavour + favourChange))

    // Count questions in a row that leave favour at 0%; enough of them ends the story in exile
    const zeroFavourStreak = nextFavour === 0 ? (Number(player.zeroFavourStreak) || 0) + 1 : 0

    // In the final chapter, the story ends once every one of its questions has been asked
    const finalTopicIds = (dialogue?.suggestedReplies || []).map((item) => item.topicId)
    const askedAfterThis = new Set([...askedTopicIds, topicId])
    const finishedFinalChapter =
      chapterId === FINAL_CHAPTER_ID && finalTopicIds.length > 0 && finalTopicIds.every((id) => askedAfterThis.has(id))

    let endingId = null
    if (zeroFavourStreak >= ZERO_FAVOUR_LIMIT) endingId = 'exile'
    else if (finishedFinalChapter) endingId = chooseEnding(nextFavour)
    const ending = await describeEnding(endingId)

    const updatedChat = {
      ...chat,
      favour: nextFavour,
      updatedAt: new Date().toISOString(),
      messages: [
        ...chat.messages,
        // topicId lets the page drop a suggested question once it has been typed instead of clicked
        { speaker: 'You', text: cleanMessage, topicId },
        { speaker: 'Augustus', text: speech, source, favourChange },
        // Augustus' closing words are kept in the chat as the last message of the story
        ...(ending ? [{ speaker: 'Augustus', text: ending.speech, ending: ending.id }] : []),
      ],
    }

    // Auto-create data/chat-history/ folders if missing
    await writeJSONFileSecure(chatFilePath, updatedChat);
    await pruneOldChats(chapterId, chatId);

    // Work out unlocks with the new favour, and save them so they're never lost
    const updatedPlayer = {
      ...player,
      favour: nextFavour,
      zeroFavourStreak,
      ending: endingId,
      chapters: {
        ...player.chapters,
        [chapterId]: {
          askedTopics: topicId === 'fallback' ? chapterRecord.askedTopics : [...askedAfterThis],
          questions: chapterRecord.questions + 1,
        },
      },
    }
    Object.assign(updatedPlayer, await getChapterAccess(updatedPlayer))
    delete updatedPlayer.maxChapterIndex
    await savePlayer(updatedPlayer)

    return res.json({
      speech,
      source,
      topicId,
      favour: nextFavour,
      favourChange,
      unlockedChapters: updatedPlayer.unlockedChapters,
      skippedChapters: updatedPlayer.skippedChapters,
      chapterProgress: describeChapterProgress(updatedPlayer),
      ending,
      chat: updatedChat,
    })
  } catch (err) {
    console.error('POST /api/chat failed:', err)
    return res.status(500).json({ error: 'Failed to process chat message' })
  }
})


// Handle errors from routes and middleware consistently.
app.use(errorHandler);


app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`)
});
