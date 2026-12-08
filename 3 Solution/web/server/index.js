import express from 'express'
import cors from 'cors'
import fs from 'node:fs/promises'
import path from 'node:path'


const app = express()
const PORT = 3001

const DATA_DIR = path.resolve('data')
const DIALOGUE_DIR = path.join(DATA_DIR, 'dialogue')
const CHAT_HISTORY_DIR = path.join(DATA_DIR, 'chat-history')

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
// startingFavour carries the player's favour over from the previous chapter
function createDefaultChat(chapterId, chatId, dialogue, startingFavour) {
  const introText =
    dialogue?.introSummary ||
    dialogue?.openingLine ||
    'Salve, visitor. I am Imperator Caesar Augustus, Princeps of Rome in 27 BCE. After decades of civil war, I have restored peace and order to the Republic—ask me of my ambitions, the Senate, or the people of Rome.'

  return {
    chatId,
    chapterId,
    favour: Number.isFinite(startingFavour) ? Math.min(100, Math.max(0, startingFavour)) : 20,
    updatedAt: new Date().toISOString(),
    messages: [{ speaker: 'Augustus', text: introText, source: 'Historical Introduction' }],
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

  const repeatNote =
    chosenTopic && repeatCount > 0 && !responsePool.repeat
      ? ' As I have already told you in our exchange today,'
      : ''

  const hint = chosenTopic ? '' : buildHint(availableTopics, topicCounts)

  return {
    topicId: chosenTopic?.id || 'fallback',
    mood,
    speech: `${repeatNote ? `${repeatNote} ` : ''}${selected.reply}${hint}`.trim(),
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
          favour: typeof chat.favour === 'number' ? chat.favour : 20,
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

// Update the current chat with a new message
app.post('/api/chat', async (req, res) => {
  const { chapterId = 'chapter-1', chatId = 'chat_1', message, startingFavour } = req.body

  if (!isSafeId(chapterId) || !isSafeId(chatId)) {
    return res.status(400).json({ error: 'Invalid chapterId or chatId' })
  }

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Message is required' })
  }

  try {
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
        chat = createDefaultChat(chapterId, chatId, dialogue, Number(startingFavour))
      } else {
        throw err
      }
    }

    const cleanMessage = message.trim()
    const currentFavour = Number(chat.favour) || 0
    const { topicId, speech, favourChange, source } = resolveReply(
      dialogue,
      cleanMessage,
      currentFavour,
      chat.messages,
    )
    const nextFavour = Math.min(100, Math.max(0, currentFavour + favourChange))

    const updatedChat = {
      ...chat,
      favour: nextFavour,
      updatedAt: new Date().toISOString(),
      messages: [
        ...chat.messages,
        // topicId lets the page drop a suggested question once it has been typed instead of clicked
        { speaker: 'You', text: cleanMessage, topicId },
        { speaker: 'Augustus', text: speech, source },
      ],
    }

    // Auto-create data/chat-history/ folders if missing
    await fs.mkdir(path.dirname(chatFilePath), { recursive: true })
    await fs.writeFile(chatFilePath, JSON.stringify(updatedChat, null, 2), 'utf8')

    return res.json({
      speech,
      source,
      topicId,
      favour: nextFavour,
      favourChange,
      chat: updatedChat,
    })
  } catch (err) {
    console.error('POST /api/chat failed:', err)
    return res.status(500).json({ error: 'Failed to process chat message' })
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


app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`)
})