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
function createDefaultChat(chatperId, chatId, dialogue) {
    const openingLine =
    dialogue?.openingLine || 'Rome is changing. Tell me, what would would know of my city?'

    return {
        chatId,
        chatperId,
        favour: 39,
        updatedAt: new Date().toISOString(),
        messages: [{ speaker: 'Augustus', text: openingLine }],
    }
}

// Pick the reply Augustus uses and his favour change
function resolveReply(dialogue, message) {
    const normalized = message.trim().toLowerCase()

    const suggestMatch = Array.isArray(dialogue?.suggestedReplies)
        ? dialogue.suggestedReplies.find(
            (item) => typeof item.text === 'string' && item.text.toLowerCase() === normalized,
        ) : null

    if (suggestMatch) {
        return {
            speech: suggestMatch.reply,
            favour: Number(suggestMatch.favourChange) || 0,
        }
    }

    const keywordRules = Array.isArray(dialogue?.keywordRules) ? dialogue.keywordRules : []
    for (const rule of keywordRules) {
        const keywords = Array.isArray(rule.keywords) ? rule.keywords : []
        const matched = keywords.some(
        (word) => typeof word === 'string' && normalized.includes(word.toLowerCase()),
        )
        if (matched) {
        return {
            speech: rule.reply,
            favourChange: Number(rule.favourChange) || 0,
        }
        }
    }

    return {
        speech:
        dialogue?.fallbackReply ||
        'An interesting question. In Rome, every answer carries a consequence.',
        favourChange: 0,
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
    const { chapterId = 'chapter-1', chatId = 'chat-1', message } = req.body

    if (!isSafeId(chatperId) || !isSafeId(chatId)) {
        return res.status(400).json({ error: 'Invalid chapterId or chatId'})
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
        try{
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
        const nextFavour = Math.min(100, Math.max(0, (Number(chat.favour) || 0) + favourChange)) // Caps the favour at 100

        const updatedChat = {
            ...chat,
            favour: nextFavour,
            updatedAt: new Date().toISOString(),
            message: [
                ...chat.messages,
                { speaker: 'You', text: cleanMessage },
                {speaker: 'Augustus', text: speech },
            ],
        }

        await fs.writeFile(chatFilePath, JSON.stringify(updatedChat, null, 2), 'utf8')

        return res.json({
            speech,
            favour: nextFavour,
            favourChange,
            chat: updatedChat,
        })
    } catch (err) {
        if (err.code === 'ENOENT') {
            return res.status(400).json({ error: 'Chat folder or file does not exist yet' })
        }
        return res.status(500).json({ error: 'Failed to process chat message' })
    }
})


app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`)
})