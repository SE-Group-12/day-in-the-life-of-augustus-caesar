/**
 * @fileoverview Loads and saves player progress and determines chapter access and progress.
 */
import path from 'node:path'
import {
  CHAPTER_IDS,
  CHAPTER_LENGTH,
  CHAPTER_REQUIREMENTS,
  STARTING_FAVOUR,
} from '../config.js'
import { readChapterChats, readDialogueOrNull, readJsonFile, writeJSONFileSecure } from '../utils/files.js'
import { playerDir } from '../utils/visitor.js'
import { getAskedTopicIds, NOT_QUESTION_TOPICS } from './matching.js'

// The player's progress through the story (see VISITORS_DIR in config.js): loading and saving it,
// and working out which chapters are open. "The player" is the visitor making the request.

const playerPath = () => path.join(playerDir(), 'player.json')

// How many questions were asked in a saved chat (small talk, refusals and clarifications don't count)
export const countQuestions = (chat) =>
  (chat?.messages || []).filter((message) => message.speaker === 'You' && !NOT_QUESTION_TOPICS.has(message.topicId))
    .length

// The player's record for one chapter: the topics asked there and how many questions in total
export function getChapterRecord(player, chapterId) {
  const record = player?.chapters?.[chapterId]
  return {
    askedTopics: Array.isArray(record?.askedTopics) ? record.askedTopics : [],
    questions: Number(record?.questions) || 0,
  }
}

// What the page needs to show each chapter's progress and which questions are already asked
export function describeChapterProgress(player) {
  return Object.fromEntries(CHAPTER_IDS.map((chapterId) => [chapterId, getChapterRecord(player, chapterId)]))
}

// Load the player's progress. If there's no record yet (a new game, or saves from before the
// record was shared by every chat), it's rebuilt from the saved chats so nothing is lost.
export async function loadPlayer() {
  try {
    return await readJsonFile(playerPath())
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }

  // Older saves kept one player file per chat; the default chat's is the one the page used
  let legacy = null
  try {
    legacy = await readJsonFile(path.join(playerDir(), 'chat_1.json'))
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

export async function savePlayer(player) {
  await writeJSONFileSecure(playerPath(), player)
}

// The most favour the player could still reach: their favour now, plus the best favour gain from
// every question they haven't asked yet in the given chapters. Used to tell when a favour
// requirement has become impossible to meet.
export async function getMaxReachableFavour(player, favour, chapterIndexes) {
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
export async function getChapterAccess(player) {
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
