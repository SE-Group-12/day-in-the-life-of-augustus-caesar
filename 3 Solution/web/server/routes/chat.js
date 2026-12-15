/**
 * @fileoverview Handles submitted dialogue, server-owned favour and progression, and chat storage.
 */
import express from 'express'
import { CHAPTER_IDS, FAREWELL_ENDING, FINAL_CHAPTER_ID, ZERO_FAVOUR_LIMIT } from '../config.js'
import { chatLimiter } from '../middleware/rateLimiter.js'
import { validateChatMessage } from '../middleware/validateRequest.js'
import { createDefaultChat, pruneOldChats } from '../services/chats.js'
import { chooseEnding, describeEnding } from '../services/endings.js'
import { ALREADY_ANSWERED_PREFIX, isTopic, resolveReply } from '../services/matching.js'
import {
  describeChapterProgress,
  getChapterAccess,
  getChapterRecord,
  loadPlayer,
  savePlayer,
} from '../services/player.js'
import {
  getChatFilePath,
  isSafeId,
  readDialogueOrNull,
  readJsonFile,
  writeJSONFileSecure,
} from '../utils/files.js'
import { redactPersonalInformation } from '../utils/privacy.js'

// POST /api/chat: the player asks Augustus a question. This is where favour, chapter unlocks and
// endings are decided, never trusted from the page.

const router = express.Router()

// Update the current chat with a new message
router.post('/chat', chatLimiter, validateChatMessage, async (req, res) => {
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

    const cleanMessage = redactPersonalInformation(message)
    const currentFavour = Number(player.favour) || 0
    // Questions already asked in this chapter, in this chat or any other
    const chapterRecord = getChapterRecord(player, chapterId)
    const askedTopicIds = new Set(chapterRecord.askedTopics)
    const resolved = resolveReply(dialogue, cleanMessage, currentFavour, chat.messages)
    const { topicId, source, quote, note } = resolved
    let { speech, favourChange } = resolved
    // Small talk and requests for clarification aren't questions: they don't move the chapter on.
    // A refusal doesn't either, but it does cost favour.
    const isQuestion = topicId === 'fallback' || isTopic(topicId)

    // Asking the same thing again can't be used to farm (or lose) favour. In this chat Augustus
    // just reminds the player of his answer; asked in another chat, he gives it again in full.
    const isRepeat = isTopic(topicId) && askedTopicIds.has(topicId)
    if (isRepeat) {
      if (!resolved.repeatedInChat) speech = `${ALREADY_ANSWERED_PREFIX} ${speech}`
      favourChange = 0
    }
    const nextFavour = Math.min(100, Math.max(0, currentFavour + favourChange))

    // Count questions in a row that leave favour at 0%; enough of them ends the story in exile.
    // Small talk and clarifications leave the count as it was.
    const previousStreak = Number(player.zeroFavourStreak) || 0
    const zeroFavourStreak =
      topicId === 'small-talk' || topicId === 'clarify' ? previousStreak : nextFavour === 0 ? previousStreak + 1 : 0

    // In the final chapter, the story ends once every one of its questions has been asked
    const finalTopicIds = (dialogue?.suggestedReplies || []).map((item) => item.topicId)
    const askedAfterThis = isTopic(topicId) ? new Set([...askedTopicIds, topicId]) : askedTopicIds
    const finishedFinalChapter =
      chapterId === FINAL_CHAPTER_ID && finalTopicIds.length > 0 && finalTopicIds.every((id) => askedAfterThis.has(id))

    let endingId = null
    if (zeroFavourStreak >= ZERO_FAVOUR_LIMIT) endingId = 'exile'
    else if (finishedFinalChapter) endingId = chooseEnding(nextFavour)
    // Saying goodbye (and then yes to "You wish to leave?") ends the visit early, with the middle
    // ending whatever the favour
    else if (resolved.smallTalk === 'leave') endingId = FAREWELL_ENDING
    const ending = await describeEnding(endingId)

    const updatedChat = {
      ...chat,
      favour: nextFavour,
      updatedAt: new Date().toISOString(),
      messages: [
        ...chat.messages,
        // topicId lets the page drop a suggested question once it has been typed instead of clicked
        // A refused message isn't kept, so it never shows again in the saved chat
        { speaker: 'You', text: topicId === 'refusal' ? '(Message withheld)' : cleanMessage, topicId },
        // confirmLeave: he has asked "You wish to leave?", so the next message is read as the answer
        { speaker: 'Augustus', text: speech, source, ...(quote ? { quote } : {}), ...(note ? { note } : {}), favourChange,...(resolved.smallTalk === 'farewell' ? { confirmLeave: true } : {}) },
        // Augustus' closing words are kept in the chat as the last message of the story
        ...(ending ? [{ speaker: 'Augustus', text: ending.speech, ending: ending.id }] : []),
      ],
    }

    // Auto-create data/chat-history/ folders if missing
    await writeJSONFileSecure(chatFilePath, updatedChat)
    await pruneOldChats(chapterId, chatId)

    // Work out unlocks with the new favour, and save them so they're never lost
    const updatedPlayer = {
      ...player,
      favour: nextFavour,
      zeroFavourStreak,
      ending: endingId,
      chapters: {
        ...player.chapters,
        [chapterId]: {
          askedTopics: [...askedAfterThis],
          questions: chapterRecord.questions + (isQuestion ? 1 : 0),
        },
      },
    }
    Object.assign(updatedPlayer, await getChapterAccess(updatedPlayer))
    delete updatedPlayer.maxChapterIndex
    await savePlayer(updatedPlayer)

    return res.json({
      speech,
      source,
      quote: Boolean(quote),
      note: note || '',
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

export default router
