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

// Check the Id is not empty
function isSafeId(value) {
    return typeof value === 'string'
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
function createDefaultChat(chapterId, chatId, dialogue) {
  const openingLine =
    dialogue?.openingLine || 'Rome is changing. Tell me, what would you know of my city?'

  return {
    chatId,
    chapterId,
    favour: 20,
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

// Pick the reply Augustus uses and his favour change
function resolveReply(dialogue, message, currentFavour) {
  const mood = getMoodBand(currentFavour)
  const normalized = message.trim().toLowerCase()
  const tokens = tokenize(message)
  const topics = Array.isArray(dialogue?.topics) ? dialogue.topics : []

  // Check if the player clicked a suggested reply mapped directly to a topicId
  const suggestedMatch = Array.isArray(dialogue?.suggestedReplies)
    ? dialogue.suggestedReplies.find(
        (item) => typeof item.text === 'string' && item.text.toLowerCase() === normalized,
      )
    : null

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

  return {
    topicId: chosenTopic?.id || 'fallback',
    mood,
    speech: selected.reply,
    favourChange: Number(selected.favourChange) || 0,
    source: selected.source || '',
  }
}

// Simple Endpoint to check if the api is working
app.get("/api/health", (req, res) => {
    res.json({ ok: true })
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

// Update the current chat with a new message
app.post('/api/chat', async (req, res) => {
  const { chapterId = 'chapter-1', chatId = 'chat_1', message } = req.body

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
        chat = createDefaultChat(chapterId, chatId, dialogue)
      } else {
        throw err
      }
    }

    const cleanMessage = message.trim()
    const { speech, favourChange } = resolveReply(dialogue, cleanMessage)
    const nextFavour = Math.min(100, Math.max(0, (Number(chat.favour) || 0) + favourChange))

    const updatedChat = {
      ...chat,
      favour: nextFavour,
      updatedAt: new Date().toISOString(),
      messages: [
        ...chat.messages,
        { speaker: 'You', text: cleanMessage },
        { speaker: 'Augustus', text: speech },
      ],
    }

    // Auto-create data/chat-history/ folders if missing
    await fs.mkdir(path.dirname(chatFilePath), { recursive: true })
    await fs.writeFile(chatFilePath, JSON.stringify(updatedChat, null, 2), 'utf8')

    return res.json({
      speech,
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