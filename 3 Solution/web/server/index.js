import express from 'express'
import cors from 'cors'
import fs from 'node:fs/promises'
import path from 'node:path'


const app = express()
const PORT = 3001

const DATA_DIR = path.resolve('data')
const DIALOGUE_DIR = path.join(DATA_DIR, 'dialogue')
const CHAT_HISTORY_DIR = path.join(DATA_DIR, 'chat-history')
// One file per player holding their favour. The server is the only thing that changes it, so it
// can't be edited from the browser.
const PLAYER_DIR = path.join(DATA_DIR, 'players')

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
const STARTING_FAVOUR = 20

app.use(cors())
app.use(express.json())

// Only allow simple ids like "chapter-1" or "chat_1", so a request can't reach files outside data/
// with something like "../"
function isSafeId(value) {
    return typeof value === 'string' && /^[a-z0-9_-]+$/i.test(value)
}

function getDialoguePath(chapterId) {
    return path.join(DIALOGUE_DIR, `${chapterId}.json`)
}

function getChatFilePath(chapterId, chatId)
{
    return path.join(CHAT_HISTORY_DIR, chapterId, `${chatId}.json`)
}

async function readJsonFile(filePath) {
    const raw = await fs.readFile(filePath, 'utf8')
    return JSON.parse(raw)
}

// Create the start chat if there is no file saved yet
// startingFavour is the player's current favour, which is shared by every chapter
function createDefaultChat(chapterId, chatId, dialogue, startingFavour) {
  const openingLine =
    dialogue?.openingLine || 'Salve, stranger. I am Augustus, Princeps of Rome. What would you know of my city?'

  return {
    chatId,
    chapterId,
    favour: Number.isFinite(startingFavour) ? Math.min(100, Math.max(0, startingFavour)) : 20,
    updatedAt: new Date().toISOString(),
    messages: [{ speaker: 'Augustus', text: openingLine }],
  }
}

function getPlayerFilePath(chatId) {
  return path.join(PLAYER_DIR, `${chatId}.json`)
}

async function readChatOrNull(chapterId, chatId) {
  try {
    return await readJsonFile(getChatFilePath(chapterId, chatId))
  } catch (err) {
    if (err.code === 'ENOENT') return null
    throw err
  }
}

const countQuestions = (chat) => (chat?.messages || []).filter((message) => message.speaker === 'You').length

// Load the player's saved favour. Saves from before players had their own file take the favour
// from their most recently updated chapter chat.
async function loadPlayer(chatId) {
  try {
    return await readJsonFile(getPlayerFilePath(chatId))
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }

  const chats = (await Promise.all(CHAPTER_IDS.map((id) => readChatOrNull(id, chatId)))).filter(Boolean)
  const latest = chats.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]
  return { favour: typeof latest?.favour === 'number' ? latest.favour : STARTING_FAVOUR }
}

async function savePlayer(chatId, player) {
  await fs.mkdir(PLAYER_DIR, { recursive: true })
  await fs.writeFile(getPlayerFilePath(chatId), JSON.stringify(player, null, 2), 'utf8')
}

// The most favour the player could still reach: their favour now, plus the best favour gain from
// every question they haven't asked yet in the given chapters. Used to tell when a favour
// requirement has become impossible to meet.
async function getMaxReachableFavour(chatId, favour, chapterIndexes) {
  let reachable = favour
  for (const index of chapterIndexes) {
    const chapterId = CHAPTER_IDS[index]
    let dialogue = null
    try {
      dialogue = await readJsonFile(getDialoguePath(chapterId))
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
      continue
    }
    const chat = await readChatOrNull(chapterId, chatId)
    const asked = getAskedTopicIds(dialogue, chat?.messages)
    for (const topic of dialogue.topics || []) {
      if (asked.has(topic.id)) continue
      const best = Math.max(0, ...Object.values(topic.responses || {}).map((r) => Number(r.favourChange) || 0))
      reachable += best
    }
  }
  return Math.min(100, reachable)
}

// Which chapters the player can enter, worked out from the saved chats and favour rather than
// trusted from the page:
// - Chapter I is always open.
// - A chapter opens once the one before it has CHAPTER_LENGTH questions asked and the player meets
//   its CHAPTER_REQUIREMENTS (e.g. 50% favour for Chapter III).
// - If a requirement can no longer be met (not enough favour left to earn in the open chapters),
//   that chapter is skipped: it stays closed, and the chapter after it opens instead, so the
//   story can still reach an ending.
// Unlocks and skips are saved on the player, so they're never lost if favour drops later.
async function getChapterAccess(chatId, player) {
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
      (unlocked.has(previous) &&
        countQuestions(await readChatOrNull(CHAPTER_IDS[previous], chatId)) >= CHAPTER_LENGTH)
    if (!previousCleared) continue

    const minFavour = CHAPTER_REQUIREMENTS[CHAPTER_IDS[index]]?.minFavour ?? 0
    if (favour >= minFavour) {
      unlocked.add(index)
    } else if ((await getMaxReachableFavour(chatId, favour, [...unlocked])) < minFavour) {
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

// Topic ids already covered in this chat. Older messages saved without a topicId are matched by text.
function getAskedTopicIds(dialogue, messages) {
  const asked = new Set()
  for (const message of messages || []) {
    if (message.speaker !== 'You') continue
    if (message.topicId) {
      asked.add(message.topicId)
      continue
    }
    const text = String(message.text || '').trim().toLowerCase()
    const match = (dialogue?.suggestedReplies || []).find((item) => item.text?.toLowerCase() === text)
    if (match?.topicId) asked.add(match.topicId)
  }
  return asked
}

// Up to three unasked topics Augustus can suggest, e.g. "Perhaps ask me of Philippi or the peace I brought."
function buildHint(topics, askedTopicIds) {
  const unasked = topics.filter((topic) => topic.hint && !askedTopicIds.has(topic.id))
  if (unasked.length === 0) return ''

  const picks = [...unasked].sort(() => Math.random() - 0.5).slice(0, 3).map((topic) => topic.hint)
  const list = picks.length === 1 ? picks[0] : `${picks.slice(0, -1).join(', ')} or ${picks.at(-1)}`
  return ` Perhaps ask me of ${list}.`
}

// Pick the reply Augustus uses and his favour change
function resolveReply(dialogue, message, currentFavour, askedTopicIds = new Set()) {
  const mood = getMoodBand(currentFavour)
  const normalized = message.trim().toLowerCase()
  const tokens = tokenize(message)
  const topics = Array.isArray(dialogue?.topics) ? dialogue.topics : []

  // Check if the player clicked a suggested reply mapped directly to a topicId
  // or typed something close to one
  const suggestedMatch =
    (Array.isArray(dialogue?.suggestedReplies)
      ? dialogue.suggestedReplies.find(
          (item) => typeof item.text === 'string' && item.text.toLowerCase() === normalized,
        )
      : null) || closestSuggestion(dialogue, message)

  let chosenTopic = null

  if (suggestedMatch?.topicId) {
    chosenTopic = topics.find((t) => t.id === suggestedMatch.topicId) || null
  }

  // Score every topic using weighted keywords
  if (!chosenTopic) {
    let bestScore = 0

    for (const topic of topics) {
      let score = 0
      const keywords = Array.isArray(topic.keywords) ? topic.keywords : []

      for (const entry of keywords) {
        const kw = entry.word.toLowerCase()
        const weight = Number(entry.weight) || 1

        // Match exact token or multi-word phrase
        if (kw.includes(' ') ? normalized.includes(kw) : tokens.includes(kw)) {
          score += weight
        }
      }

      const minRequired = Number(topic.minScore) || 1
      if (score >= minRequired && score > bestScore) {
        bestScore = score
        chosenTopic = topic
      }
    }
  }

  // Pick the mood appropriate response
  const responsePool = chosenTopic?.responses || dialogue?.fallbacks || {}
  const selected = responsePool[mood] ||
    responsePool.mid || {
      reply: 'An interesting question. In Rome, every answer carries a consequence.',
      favourChange: 0,
      source: 'Roman Historical Records',
    }

  // When nothing matched, point the player towards topics they haven't asked about yet
  const hint = chosenTopic ? '' : buildHint(topics, askedTopicIds)

  return {
    topicId: chosenTopic?.id || 'fallback',
    mood,
    speech: selected.reply + hint,
    favourChange: Number(selected.favourChange) || 0,
    source: selected.source || '',
  }
}

// Simple Endpoint to check if the api is working
app.get("/api/health", (req, res) => {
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
            openingLine: dialogue.openingLine || '',
            suggestions: suggestions.map(({ text, tone, topicId }) => ({ text, tone, topicId })),
        })
    } catch (err) {
        if (err.code === 'ENOENT') {
            return res.status(404).json({ error: 'Dialogue not found' })
        }
        return res.status(500).json({ error: 'Failed to load suggestions' })
    }
})

// Load a saved chapter's chat
app.get('/api/chats/:chapterId/:chatId', async (req, res) => {
    const { chapterId, chatId } = req.params

    if (!isSafeId(chapterId) || !isSafeId(chatId)) {
        return res.status(400).json({ error: 'Invalud chapterId or chatId '})
    }

    try {
        const chat = await readJsonFile(getChatFilePath(chapterId, chatId))
        return res.json(chat)
    } catch (err) {
        if (err.code === "ENOENT") {
            return res.status(404).json({ error: 'Chat not found' })
        }
        return res.status(500).json({ error: 'Failed to load chat' })
    }
})

// The player's favour and how far they've unlocked, for the page to display
app.get('/api/progress/:chatId', async (req, res) => {
    const { chatId } = req.params

    if (!isSafeId(chatId)) {
        return res.status(400).json({ error: 'Invalid chatId' })
    }

    try {
        const player = await loadPlayer(chatId)
        return res.json({
            favour: player.favour,
            ...(await getChapterAccess(chatId, player)),
            chapterLength: CHAPTER_LENGTH,
            chapterRequirements: CHAPTER_REQUIREMENTS,
            ending: await describeEnding(player.ending),
        })
    } catch (err) {
        console.error('GET /api/progress failed:', err)
        return res.status(500).json({ error: 'Failed to load progress' })
    }
})

// Restart the whole story: every chapter's chat and the player's favour together.
// (There's deliberately no way to clear a single chapter, or its questions could be asked
// again for more favour.)
app.delete('/api/progress/:chatId', async (req, res) => {
    const { chatId } = req.params

    if (!isSafeId(chatId)) {
        return res.status(400).json({ error: 'Invalid chatId' })
    }

    try {
        await Promise.all([
            ...CHAPTER_IDS.map((chapterId) => fs.rm(getChatFilePath(chapterId, chatId), { force: true })),
            fs.rm(getPlayerFilePath(chatId), { force: true }),
        ])
        return res.json({ ok: true })
    } catch (err) {
        console.error('DELETE /api/progress failed:', err)
        return res.status(500).json({ error: 'Failed to restart' })
    }
})

// Update the current chat with a new message
app.post('/api/chat', async (req, res) => {
  // Favour and chapter unlocks are worked out here, never taken from the request
  const { chapterId = 'chapter-1', chatId = 'chat_1', message } = req.body

  if (!isSafeId(chapterId) || !isSafeId(chatId)) {
    return res.status(400).json({ error: 'Invalid chapterId or chatId' })
  }

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Message is required' })
  }

  const chapterIndex = CHAPTER_IDS.indexOf(chapterId)
  if (chapterIndex === -1) {
    return res.status(400).json({ error: 'Unknown chapter' })
  }

  try {
    const player = await loadPlayer(chatId)
    // Once an ending has been reached the story is over until the player restarts
    if (player.ending) {
      return res.status(403).json({ error: 'The story has ended', ending: await describeEnding(player.ending) })
    }
    if (!(await getChapterAccess(chatId, player)).unlockedChapters.includes(chapterIndex)) {
      return res.status(403).json({ error: 'That chapter is still locked' })
    }

    let dialogue = null
    try {
      dialogue = await readJsonFile(getDialoguePath(chapterId))
    } catch (err) {
      if (err.code !== 'ENOENT') throw err
    }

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

    const cleanMessage = message.trim()
    const currentFavour = Number(player.favour) || 0
    const askedTopicIds = getAskedTopicIds(dialogue, chat.messages)
    const resolved = resolveReply(dialogue, cleanMessage, currentFavour, askedTopicIds)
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
    await fs.mkdir(path.dirname(chatFilePath), { recursive: true })
    await fs.writeFile(chatFilePath, JSON.stringify(updatedChat, null, 2), 'utf8')
    // Work out unlocks with the new favour, and save them so they're never lost
    const updatedPlayer = { ...player, favour: nextFavour, zeroFavourStreak, ending: endingId }
    Object.assign(updatedPlayer, await getChapterAccess(chatId, updatedPlayer))
    delete updatedPlayer.maxChapterIndex
    await savePlayer(chatId, updatedPlayer)

    return res.json({
      speech,
      source,
      topicId,
      favour: nextFavour,
      favourChange,
      unlockedChapters: updatedPlayer.unlockedChapters,
      skippedChapters: updatedPlayer.skippedChapters,
      ending,
      chat: updatedChat,
    })
  } catch (err) {
    console.error('POST /api/chat failed:', err)
    return res.status(500).json({ error: 'Failed to process chat message' })
  }
})


app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`)
})