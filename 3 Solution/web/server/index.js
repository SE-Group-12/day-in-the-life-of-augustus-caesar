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

function sanitizeMessage(text) {
  return String(text)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function containsPersonalInformation(text) {
  const normalized = String(text)
  return /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(normalized)
    || /\b(?:\+\d{1,3}[ -]?)?(?:\(?\d{2,4}\)?[ -]?){2,4}\d{3,4}\b/.test(normalized)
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
function resolveReply(dialogue, message, currentFavour, askedTopicIds = new Set(), recentYouMessages = []) {
  const mood = getMoodBand(currentFavour)
  const normalized = message.trim().toLowerCase()
  const tokens = tokenize(message)
  const topics = Array.isArray(dialogue?.topics) ? dialogue.topics : []

  const greetings = new Set(['hello', 'hi', 'hey', 'salve', 'good morning', 'good afternoon', 'good evening'])
  if (greetings.has(normalized)) {
    return {
      topicId: 'greeting',
      mood,
      speech: 'Salve. I am Augustus, Princeps of Rome. Ask me about grain, the public games, or life in the city.',
      favourChange: 1,
      source: 'Augustan Rome',
    }
  }

  const unsafeRequest = /\b(nude|sex|porn|hate|kill|bomb|weapon|suicide)\b/i.test(normalized)
  if (unsafeRequest) {
    return {
      topicId: 'safety',
      mood,
      speech: 'Let us keep our conversation within the history and life of Rome. Ask me about its people, government, grain supply, or public games.',
      favourChange: 0,
      source: 'Augustan Rome',
    }
  }

  if (recentYouMessages.some((text) => text.trim().toLowerCase() === normalized)) {
    return {
      topicId: 'repetition',
      mood,
      speech: 'You have asked that already. I shall answer the same history no differently: consider a related question about Rome, or ask for the limits of what the record tells us.',
      favourChange: 0,
      source: 'Augustan Rome',
    }
  }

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

  const cleanMessage = sanitizeMessage(message)
  if (!cleanMessage) {
    return res.status(400).json({ error: 'Message is required' })
  }
  if (cleanMessage.length > 500) {
    return res.status(400).json({ error: 'Message must be 500 characters or fewer' })
  }
  if (containsPersonalInformation(cleanMessage)) {
    return res.status(400).json({
      error: 'Please do not send email addresses or phone numbers. This conversation is for Roman history.',
    })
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

    const currentFavour = Number(chat.favour) || 0
    const askedTopicIds = getAskedTopicIds(dialogue, chat.messages)
    const recentYouMessages = (chat.messages || [])
      .filter((entry) => entry.speaker === 'You')
      .map((entry) => String(entry.text || ''))
      .slice(-10)
    const { topicId, speech, favourChange, source } = resolveReply(
      dialogue,
      cleanMessage,
      currentFavour,
      askedTopicIds,
      recentYouMessages,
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


app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`)
})