import { useEffect, useRef, useState } from 'react'
import './App.css'
import FavourPillar from './FavourPillar'
import Tutorial from './Tutorial'
import Annals from './Annals'
import RomanCoin from './RomanCoin'
import annalsEntries from './annalsEntries'
import {
  isMuted,
  playChapter,
  playCoin,
  playEnding,
  playFavourDown,
  playFavourUp,
  playVoiceBlip,
  setMuted,
} from './sfx'
import TypewriterText from './TypewriterText'
import forumTemple from './assets/forum-temple.png'
import forumTempleDay from './assets/forum-temple-day.png'
import palatineHouse from './assets/palatine-house.png'
import forumTempleSunset from './assets/forum-temple-sunset.png'
import guardSpear from './assets/guard-spear.png'
import guardSword from './assets/guard-sword.png'
import augustusPortrait from './assets/augustus-portrait.png'
import augustusAngry from './assets/augustus-angry.png'
import augustusStern from './assets/augustus-stern.png'
import augustusSceptical from './assets/augustus-sceptical.png'
import augustusBored from './assets/augustus-bored.png'
import augustusFrustrated from './assets/augustus-frustrated.png'
import augustusHaughty from './assets/augustus-haughty.png'
import augustusInspired from './assets/augustus-inspired.png'
import augustusProud from './assets/augustus-proud.png'
import augustusThoughtful from './assets/augustus-thoughtful.png'
import augustusPleased from './assets/augustus-pleased.png'
import augustusMoved from './assets/augustus-moved.png'

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3001';
const DEFAULT_CHAT_ID = 'chat_1'
// The whole story takes place over a single day, late in Augustus' life
const STORY_YEAR = 'AD 12'
const PROGRESS_KEY = 'augustus_progress'
// Prevent local data from being recreated after the user clears browser data.
// This restriction lasts until the current browser tab's session ends.
const LOCAL_PERSISTENCE_DISABLED_KEY =
  'augustus_local_persistence_disabled';
// Set once the player has finished or skipped the how-to-play tour, so it only opens by itself once
const TUTORIAL_KEY = 'augustus_tutorial_seen'
// Annals entries the player has already seen, so newly unlocked ones can be marked "New"
const ANNALS_SEEN_KEY = 'augustus_annals_seen'
// How long the "new entry" notification stays on screen (ms)
const ANNALS_TOAST_LENGTH = 6000

/**
 * Return Annals entry identifiers revealed by the supplied dialogue topics.
 *
 * @param {Set<string>} askedTopics Dialogue topic identifiers asked during the game.
 * @returns {string[]} Identifiers of newly or previously revealed Annals entries.
 */
const unlockedEntryIds = (askedTopics) =>
  annalsEntries
    .filter((entry) => entry.unlockedBy.some((topicId) => askedTopics.has(topicId)))
    .map((entry) => entry.id)
const REQUEST_TIMEOUT_MS = 4500
const INITIAL_LOAD_TIMEOUT_MS = 2500

// The story's chapters, in order. Each one's dialogue lives in server/data/dialogue/<id>.json.
const chapters = [
  {
    id: 'chapter-1',
    numeral: 'I',
    title: 'First Light',
    tagline: 'The city awakens',
    background: forumTemple,
    location: 'THE ROMAN FORUM',
    sceneDescription: 'The Roman Forum at first light',
  },
  {
    id: 'chapter-2',
    numeral: 'II',
    title: 'The Senate',
    tagline: 'Among the senators',
    background: forumTempleDay,
    location: 'THE ROMAN FORUM',
    sceneDescription: 'The Roman Forum by day',
  },
  // minFavour is only shown to the player; the server enforces it (CHAPTER_REQUIREMENTS in server/index.js)
  {
    id: 'chapter-3',
    numeral: 'III',
    title: 'The House of Augustus',
    tagline: 'Family and heirs',
    background: palatineHouse,
    location: 'THE PALATINE',
    sceneDescription: "Augustus' house on the Palatine at sunset",
    minFavour: 50,
  },
  {
    id: 'chapter-4',
    numeral: 'IV',
    title: 'Legacy',
    tagline: 'What Rome remembers',
    background: forumTempleSunset,
    location: 'THE ROMAN FORUM',
    sceneDescription: 'The Roman Forum at sunset',
  },
]

// Chapter transition timing (ms): the screen fades to the title card, the chapter swaps
// underneath while it's covered, then the card fades away. Must match the CSS animation length.
const TRANSITION_SWAP_AT = 1100
const TRANSITION_LENGTH = 3400

// Number of questions that complete a chapter. Players don't need to ask every suggested question.
const CHAPTER_LENGTH = 10

// Favour ranks shown under the favour pillar.
const ENEMY_THRESHOLD = 10
const STARTING_FAVOUR = 20

const favourRanks = [
  { name: 'Enemy', min: 0 },
  { name: 'Stranger', min: ENEMY_THRESHOLD },
  { name: 'Citizen', min: 35 },
  { name: 'Client', min: 50 },
  { name: 'Friend of Augustus', min: 80 },
]

// Augustus' default expression, used at the start and after neutral replies.
const neutralPortrait = { src: augustusPortrait, alt: 'Augustus, calm, wearing a golden laurel wreath' }

// Expressions shown when a reply loses favour. One is picked at random each time.
const displeasedPortraits = [
  { src: augustusAngry, alt: 'Augustus, shouting in anger' },
  { src: augustusStern, alt: 'Augustus, frowning sternly' },
  { src: augustusSceptical, alt: 'Augustus, looking sceptical' },
  { src: augustusBored, alt: 'Augustus, resting his chin on his hand, bored' },
  { src: augustusFrustrated, alt: 'Augustus, hand to his forehead in frustration' },
  { src: augustusHaughty, alt: 'Augustus, looking down his nose, unimpressed' },
]

// Expressions shown when a reply gains favour. One is picked at random each time.
const pleasedPortraits = [
  { src: augustusInspired, alt: 'Augustus, gazing upward, inspired' },
  { src: augustusProud, alt: 'Augustus, chin raised with a proud smile' },
  { src: augustusThoughtful, alt: 'Augustus, hand to his chin, considering your words' },
  { src: augustusPleased, alt: 'Augustus, smiling, pleased' },
]

// Augustus' face for each ending (the server decides which ending the player gets)
const endingPortraits = {
  exile: { src: augustusAngry, alt: 'Augustus, shouting in anger' },
  citizen: neutralPortrait,
  friend: { src: augustusMoved, alt: 'Augustus, eyes lowered, quietly moved' },
}

// After Augustus finishes typing his answer to the last question, how long the player has to
// read it before the ending screen opens (ms). They can also press Continue to open it sooner.
const ENDING_SCREEN_DELAY = 2500

/**
 * Create a unique identifier for a newly started conversation.
 *
 * @returns {string} The generated chat identifier.
 */
function createNewChatId() {
  return `chat_${Date.now()}`
}

/**
 * Generate the browser-storage key for a chapter's active chat.
 *
 * @param {string} chapterId Chapter identifier.
 * @returns {string} The active-chat storage key.
 */
function activeChatKey(chapterId) {
  return `augustus_active_chat_${chapterId}`
}

/**
 * Generate the browser-storage key for a chapter conversation cache.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @returns {string} The conversation cache key.
 */
function cacheKey(chapterId, chatId) {
  return `augustus_chat_${chapterId}_${chatId}`
}

// Picks an expression from the list, never the same one twice in a row.
/**
 * Select a portrait without immediately repeating the current portrait.
 *
 * @param {{src: string, alt: string}[]} portraits Available portrait options.
 * @param {{src: string, alt: string}} current Currently displayed portrait.
 * @returns {{src: string, alt: string}|undefined} The selected portrait.
 */
function pickPortrait(portraits, current) {
  const options = portraits.filter((portrait) => portrait !== current)
  return options[Math.floor(Math.random() * options.length)]
}

// A small, stable hash so the suggested questions look shuffled but don't change between re-renders.
/**
 * Produce a stable numeric hash for deterministic question ordering.
 *
 * @param {string} text Text to hash.
 * @returns {number} Unsigned stable hash value.
 */
function hashString(text) {
  let hash = 0
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return hash >>> 0
}

const initialMessages = [
  { speaker: 'Augustus', text: 'Salve, stranger. I am Augustus, Princeps of Rome. What would you know of my city?' },
]

/**
 * Safely read and parse a JSON value from browser local storage.
 *
 * @param {string} key Local-storage key.
 * @returns {*} Parsed value, or null when unavailable or invalid.
 */
function readStored(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/**
 * Safely serialize and write a value to browser local storage.
 *
 * @param {string} key Local-storage key.
 * @param {*} data Value to store.
 * @returns {void}
 */
function writeStored(key, data) {
  try {
    if (
      sessionStorage.getItem(LOCAL_PERSISTENCE_DISABLED_KEY) === '1'
    ) {
      return;
    }

    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

/**
 * Read one cached chapter conversation.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @returns {*} Cached conversation, or null when unavailable.
 */
const readCachedChat = (chapterId, chatId) => readStored(cacheKey(chapterId, chatId))

/**
 * Write one chapter conversation into the browser cache.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @param {*} data Conversation cache value.
 * @returns {void}
 */
const writeCachedChat = (chapterId, chatId, data) => writeStored(cacheKey(chapterId, chatId), data)

/**
 * Read and normalize saved player progress.
 *
 * @returns {{chapterIndex: number, unlockedChapters: number[], skippedChapters: number[], chapterProgress: object, favour: number|null}} Saved and defaulted progress.
 */
function readProgress() {
  const progress = readStored(PROGRESS_KEY)
  /**
   * Clamp a saved chapter index to the available chapter range.
   *
   * @param {*} value Candidate chapter index.
   * @returns {number} Clamped chapter index.
   */
  const clampIndex = (value) => Math.min(Math.max(value, 0), chapters.length - 1)
  const chapterIndex = clampIndex(Number.isInteger(progress?.chapterIndex) ? progress.chapterIndex : 0)
  const savedMax = Number.isInteger(progress?.maxChapterIndex) ? progress.maxChapterIndex : 0
  const unlockedChapters = Array.isArray(progress?.unlockedChapters)
    ? progress.unlockedChapters
    : Array.from({ length: clampIndex(Math.max(chapterIndex, savedMax)) + 1 }, (_, index) => index)
  return {
    chapterIndex,
    unlockedChapters,
    skippedChapters: Array.isArray(progress?.skippedChapters) ? progress.skippedChapters : [],
    chapterProgress: progress?.chapterProgress && typeof progress.chapterProgress === 'object' ? progress.chapterProgress : {},
    favour: typeof progress?.favour === 'number' ? progress.favour : null,
  }
}

/**
 * Validate and normalize a server-provided list of chapter indexes.
 *
 * @param {*} list Candidate chapter index list.
 * @returns {number[]|null} Valid chapter indexes, or null for invalid input.
 */
const cleanChapterList = (list) =>
  Array.isArray(list) ? list.filter((i) => Number.isInteger(i) && chapters[i]) : null

/**
 * Merge partial progress changes into browser storage.
 *
 * @param {object} changes Progress fields to update.
 * @returns {void}
 */
function saveProgress(changes) {
  writeStored(PROGRESS_KEY, { ...readProgress(), ...changes })
}

/**
 * Resolve the messages and speech state for a cached chat.
 *
 * @param {string} chapterId Chapter identifier.
 * @param {string} chatId Conversation identifier.
 * @returns {{messages: object[], speech: string, favour: number|undefined}} Cached chat state.
 */
function chatStateFor(chapterId, chatId) {
  const cachedChat = readCachedChat(chapterId, chatId)
  const messages =
    Array.isArray(cachedChat?.messages) && cachedChat.messages.length > 0 ? cachedChat.messages : initialMessages
  const lastAugustus = [...messages].reverse().find((message) => message.speaker === 'Augustus')
  return { messages, speech: lastAugustus?.text || initialMessages[0].text, favour: cachedChat?.favour }
}

/**
 * Render the complete Day in the Life of Augustus Caesar experience.
 *
 * @returns {import('react').JSX.Element} The application screen.
 */
function App() {
  const [chapterIndex, setChapterIndex] = useState(() => readProgress().chapterIndex)
  const [unlockedChapters, setUnlockedChapters] = useState(() => readProgress().unlockedChapters)
  const [skippedChapters, setSkippedChapters] = useState(() => readProgress().skippedChapters)
  // Questions asked in each chapter across all of its chats, from the server: { askedTopics, questions }
  const [chapterProgressMap, setChapterProgressMap] = useState(() => readProgress().chapterProgress)
  const furthestChapterIndex = Math.max(0, ...unlockedChapters)
  const chapter = chapters[chapterIndex]
  const nextChapter = chapters[chapterIndex + 1]

  const [chatId, setChatId] = useState(
    () => readStored(activeChatKey(chapter.id)) || DEFAULT_CHAT_ID,
  )
  const [savedChats, setSavedChats] = useState([])
  const [introText, setIntroText] = useState(initialMessages[0].text)

  const [chaptersOpen, setChaptersOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [chatLogOpen, setChatLogOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [chatsListOpen, setChatsListOpen] = useState(true)
  const [tutorialOpen, setTutorialOpen] = useState(() => !readStored(TUTORIAL_KEY))
  // While the Annals is open: the entries that were new when it was opened (null when closed)
  const [annalsNewIds, setAnnalsNewIds] = useState(null)
  // A short notification when a question reveals a new entry: { titles } (null when hidden)
  const [annalsToast, setAnnalsToast] = useState(null)
  const [soundOn, setSoundOn] = useState(() => !isMuted())
  const annalsToastTimer = useRef(null)
  const [annalsSeen, setAnnalsSeen] = useState(() => {
    const saved = readStored(ANNALS_SEEN_KEY)
    return Array.isArray(saved) ? saved : []
  })

  const initialChatState = chatStateFor(chapter.id, chatId)

  // Favour belongs to the whole story, not to one chat, so it's the same whichever chat is open
  const [favour, setFavour] = useState(() => readProgress().favour ?? STARTING_FAVOUR)
  const [messages, setMessages] = useState(() => initialChatState.messages)
  const [reply, setReply] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [failedMessage, setFailedMessage] = useState('')
  const [speech, setSpeech] = useState(() => initialChatState.speech)
  const [favourChange, setFavourChange] = useState(null)
  const [portrait, setPortrait] = useState(neutralPortrait)
  // Only one question can be waiting for Augustus at a time (turn-based), but the player can still
  // switch chats or chapters while it waits (R-UI-10). sendingFrom is the chat that question is in.
  const [sending, setSending] = useState(false)
  const [sendingFrom, setSendingFrom] = useState(null)
  const sendingHere = sending && sendingFrom?.chapterId === chapter.id && sendingFrom?.chatId === chatId
  // The chat on screen right now, readable from inside a request that finishes later
  const activeChatRef = useRef({ chapterId: chapter.id, chatId })
  useEffect(() => {
    activeChatRef.current = { chapterId: chapter.id, chatId }
  }, [chapter.id, chatId])
  const [suggestions, setSuggestions] = useState([])
  const [transition, setTransition] = useState(null)
  const transitionTimers = useRef([])
  const chatHistoryRef = useRef(null)

  const [ending, setEnding] = useState(null)
  const [endingScreenOpen, setEndingScreenOpen] = useState(false)
  const [endingRevealed, setEndingRevealed] = useState(false)
  const endingTimer = useRef(null)
  const endingPending = Boolean(ending) && !endingRevealed

  useEffect(() => {
    if (!chatLogOpen || !chatHistoryRef.current) return
    chatHistoryRef.current.scrollTop = 0
  }, [messages.length, chatLogOpen])

  const exchanges = messages.filter((message) => message.speaker === 'You').length
  const rankIndex = favourRanks.findLastIndex((rank) => favour >= rank.min)
  const currentRank = favourRanks[rankIndex]
  const nextRank = favourRanks[rankIndex + 1]

  // A question counts as asked if it was asked in this chat or any other chat in this chapter
  const chapterRecord = chapterProgressMap[chapter.id]
  const playerMessages = messages.filter((message) => message.speaker === 'You')
  const askedTopicIds = new Set([
    ...(Array.isArray(chapterRecord?.askedTopics) ? chapterRecord.askedTopics : []),
    ...playerMessages.map((message) => message.topicId).filter(Boolean),
  ])
  const chapterQuestions = Math.max(Number(chapterRecord?.questions) || 0, exchanges)

  // Every topic asked anywhere in the story, which decides what the Annals reveals
  const allAskedTopics = new Set([
    ...Object.values(chapterProgressMap).flatMap((record) =>
      Array.isArray(record?.askedTopics) ? record.askedTopics : [],
    ),
    ...askedTopicIds,
  ])
  const unlockedAnnalsIds = unlockedEntryIds(allAskedTopics)
  const newAnnalsIds = unlockedAnnalsIds.filter((id) => !annalsSeen.includes(id))
  const askedTexts = new Set(playerMessages.map((message) => message.text.trim().toLowerCase()))
  /**
   * Determine whether a suggested question has already been asked.
   *
   * @param {{topicId?: string, text: string}} item Suggested question.
   * @returns {boolean} True when the question or topic was already asked.
   */
  const isAsked = (item) =>
    askedTopicIds.has(item.topicId) || askedTexts.has(item.text.trim().toLowerCase())

  const isFinalChapter = chapterIndex === chapters.length - 1
  const chapterLength = isFinalChapter && suggestions.length > 0 ? suggestions.length : CHAPTER_LENGTH
  const progressCount = Math.min(
    isFinalChapter && suggestions.length > 0 ? suggestions.filter(isAsked).length : chapterQuestions,
    chapterLength,
  )
  const chapterProgress = Math.round((progressCount / chapterLength) * 100)
  const chapterComplete = progressCount >= chapterLength
  const nextChapterSkipped = skippedChapters.includes(chapterIndex + 1)
  const nextChapterLocked =
    Boolean(nextChapter?.minFavour) &&
    chapterComplete &&
    !unlockedChapters.includes(chapterIndex + 1) &&
    !nextChapterSkipped
  const continueIndex = unlockedChapters.filter((index) => index > chapterIndex).sort((a, b) => a - b)[0]
  const continueChapter = chapters[continueIndex]

  const chatExchanges = []
  messages.forEach((message, index) => {
    if (message.ending && !endingRevealed) return
    if (message.speaker === 'You') {
      chatExchanges.push({
        key: index,
        number: chatExchanges.filter((e) => e.question).length + 1,
        question: message,
      })
    } else {
      const last = chatExchanges.at(-1)
      if (last?.question && !last.answer) last.answer = message
      else chatExchanges.push({ key: index, number: 0, answer: message })
    }
  })
  chatExchanges.reverse()

  const turnSeed = `${chapter.id}:${chatId}:${chapterQuestions}`
  /**
   * Select a suggested question for the requested favour tone.
   *
   * @param {'raise'|'lower'} tone Desired favour impact.
   * @returns {{text: string, topicId: string, tone: string, asked: boolean}|undefined} Selected suggestion.
   */
  const nextQuestion = (tone) => {
    const pool = suggestions.filter((item) => item.tone === tone)
    const unasked = pool.filter((item) => !isAsked(item))
    const options = unasked.length > 0 ? unasked : pool
    const pick = [...options].sort(
      (a, b) => hashString(`${turnSeed}:${a.text}`) - hashString(`${turnSeed}:${b.text}`),
    )[0]
    return pick && { ...pick, asked: unasked.length === 0 }
  }
  const shownReplies = [nextQuestion('raise'), nextQuestion('lower')].filter(Boolean)
  if (hashString(turnSeed) % 2 === 1) shownReplies.reverse()

  useEffect(() => {
    const mobileBreakpoint = window.matchMedia('(max-width: 700px)')
    /**
     * Synchronize side-panel visibility with the mobile breakpoint.
     *
     * @param {MediaQueryListEvent} event MatchMedia change event.
     * @returns {void}
     */
    const updatePanels = (event) => {
      setChaptersOpen(!event.matches)
      setChatLogOpen(!event.matches)
    }

    mobileBreakpoint.addEventListener('change', updatePanels)
    return () => mobileBreakpoint.removeEventListener('change', updatePanels)
  }, [])

    useEffect(() => {
      let ignore = false
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), INITIAL_LOAD_TIMEOUT_MS)

      /**
       * Load shared favour and chapter progress from the backend.
       *
       * @returns {Promise<void>}
       */
      async function loadProgressFromServer() {
        try {
          const res = await fetch(`${API_BASE}/api/progress`, {
            signal: controller.signal,
          })
          if (!res.ok) return
          const data = await res.json()
          if (ignore) return
          if (typeof data.favour === 'number') setFavour(data.favour)
          if (data.chapterProgress) {
            setChapterProgressMap(data.chapterProgress)
            saveProgress({ chapterProgress: data.chapterProgress })
          }
          if (data.ending) {
            setEnding(data.ending)
            setEndingRevealed(true)
            setPortrait(endingPortraits[data.ending.id] || neutralPortrait)
          }
          const unlocked = cleanChapterList(data.unlockedChapters)
          if (unlocked) {
            const skipped = cleanChapterList(data.skippedChapters) || []
            setUnlockedChapters(unlocked)
            setSkippedChapters(skipped)
            if (!unlocked.includes(readProgress().chapterIndex)) {
              const furthest = Math.max(0, ...unlocked)
              const nextId = readStored(activeChatKey(chapters[furthest].id)) || DEFAULT_CHAT_ID
              const saved = chatStateFor(chapters[furthest].id, nextId)
              setChapterIndex(furthest)
              setChatId(nextId)
              setMessages(saved.messages)
              setSpeech(saved.speech)
              saveProgress({ chapterIndex: furthest })
            }
            saveProgress({ unlockedChapters: unlocked, skippedChapters: skipped, favour: data.favour })
          }
        } catch {
          // Keep cached values until server is reachable
        } finally {
          clearTimeout(timeoutId)
        }
      }

      loadProgressFromServer()
      return () => {
        ignore = true
        clearTimeout(timeoutId)
        controller.abort()
      }
      // Progress is shared by every chat, so it only needs loading once
    }, [])


  useEffect(
    () => () => {
      transitionTimers.current.forEach(clearTimeout)
      clearTimeout(endingTimer.current)
      clearTimeout(annalsToastTimer.current)
    },
    [],
  )

    useEffect(() => {
      let ignore = false
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), INITIAL_LOAD_TIMEOUT_MS)

      /**
       * Load the current chapter's opening line and suggested replies.
       *
       * @returns {Promise<void>}
       */
      async function loadSuggestions() {
        try {
          const res = await fetch(`${API_BASE}/api/dialogue/${chapter.id}/suggestions`, {
            signal: controller.signal,
          })
          if (!res.ok) return
          const data = await res.json()
          if (ignore) return
          if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions)

          if (data.openingLine) {
            setIntroText(data.openingLine)
            setMessages((current) =>
              current.every((message) => message.speaker === 'Augustus')
                ? [{ speaker: 'Augustus', text: data.openingLine }]
                : current,
            )
            setSpeech((current) => (current === initialMessages[0].text ? data.openingLine : current))
          }
        } catch {
          // No suggestions if server isn't reachable
        } finally {
          clearTimeout(timeoutId)
        }
      }

      loadSuggestions()
      return () => {
        ignore = true
        clearTimeout(timeoutId)
        controller.abort()
      }
    }, [chapter.id])


    /**
     * Refresh the saved-conversation list for a chapter.
     *
     * @param {string} [targetChapterId=chapter.id] Chapter identifier.
     * @param {AbortSignal} [signal] Optional fetch cancellation signal.
     * @returns {Promise<object[]>} Saved chat metadata.
     */
    async function refreshSavedChats(targetChapterId = chapter.id, signal) {
      try {
        const res = await fetch(`${API_BASE}/api/chats/${targetChapterId}`, signal ? { signal } : undefined)
        if (!res.ok) return []
        const data = await res.json()
        const list = Array.isArray(data.chats) ? data.chats : []
        setSavedChats(list)
        return list
      } catch {
        return []
      }
    }

    useEffect(() => {
      let ignore = false
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), INITIAL_LOAD_TIMEOUT_MS)

      /**
       * Load the active chapter chat and update browser cache.
       *
       * @returns {Promise<void>}
       */
      async function loadChapterState() {
        writeStored(activeChatKey(chapter.id), chatId)

        const list = await refreshSavedChats(chapter.id, controller.signal)
        if (ignore) return

        const isSaved = list.some((item) => item.chatId === chatId)
        if (!isSaved && chatId !== DEFAULT_CHAT_ID) return

        try {
          const res = await fetch(`${API_BASE}/api/chats/${chapter.id}/${chatId}`, {
            signal: controller.signal,
          })
          if (!res.ok) return
          const data = await res.json()
          if (ignore) return

          if (Array.isArray(data.messages) && data.messages.length > 0) {
            setMessages(data.messages)
            const lastAugustus = [...data.messages].reverse().find((m) => m.speaker === 'Augustus')
            if (lastAugustus?.text) {
              setSpeech(lastAugustus.text)
            }
          }
          writeCachedChat(chapter.id, chatId, {
            favour: typeof data.favour === 'number' ? data.favour : STARTING_FAVOUR,
            messages: Array.isArray(data.messages) ? data.messages : initialMessages,
          })
        } catch {
          // Stay on cached or default state if server isn't reachable yet
        } finally {
          clearTimeout(timeoutId)
        }
      }

      loadChapterState()

      return () => {
        ignore = true
        clearTimeout(timeoutId)
        controller.abort()
      }
    }, [chapter.id, chatId])


    /**
     * Submit a user message to the backend and apply the returned conversation state.
     *
     * @param {string} text Message text to send.
     * @returns {Promise<void>}
     */
    async function submitMessage(text) {
    if (!text || sending || ending) return
    // Where this question was asked, in case the player moves to another chat before the answer
    const sentChapterId = chapter.id
    const sentChatId = chatId
    /**
     * Check whether the request still belongs to the currently displayed chat.
     *
     * @returns {boolean} True when the active chat matches the request.
     */
    const isStillOpen = () =>
      activeChatRef.current.chapterId === sentChapterId && activeChatRef.current.chatId === sentChatId
    setSending(true)
    setSendingFrom({ chapterId: sentChapterId, chatId: sentChatId })
    setErrorMessage('')
    setFailedMessage('')

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          chapterId: sentChapterId,
          chatId: sentChatId,
          message: text,
        }),
      })

      if (!res.ok) {
        const error = await res.json().catch(() => null)
        if (error?.ending) {
          setEnding(error.ending)
          revealEnding(error.ending)
          return
        }
        throw new Error(error?.error || `Request failed with status ${res.status}`)
      }

      const data = await res.json()
      const nextMessages = Array.isArray(data.chat?.messages)
        ? data.chat.messages
        : [
            ...messages,
            { speaker: 'You', text },
            { speaker: 'Augustus', text: data.speech, source: data.source || '' },
          ]
      const nextFavour =
        typeof data.favour === 'number'
          ? data.favour
          : typeof data.chat?.favour === 'number'
            ? data.chat.favour
            : favour
      const delta = typeof data.favourChange === 'number' ? data.favourChange : 0
      const stillOpen = isStillOpen()

      // Favour and progress belong to the whole story, so they update wherever the player is now
      setFavour(nextFavour)
      // Clear the box only if it still holds the question just sent, not a new one typed while waiting
      setReply((current) => (current.trim() === text.trim() ? '' : current))

      // The answer itself only goes on screen if its chat is still the one being shown;
      // otherwise it's saved and appears when the player goes back to that chat
      if (stillOpen) {
        setMessages(nextMessages)
        setSpeech(data.speech)
        setFavourChange(delta === 0 ? null : delta)
        if (delta > 0) {
          setPortrait(pickPortrait(pleasedPortraits, portrait))
          playFavourUp()
        } else if (delta < 0) {
          setPortrait(pickPortrait(displeasedPortraits, portrait))
          playFavourDown()
        } else {
          setPortrait(neutralPortrait)
        }
      }

      writeCachedChat(sentChapterId, sentChatId, {
        favour: nextFavour,
        messages: nextMessages,
      })
      if (activeChatRef.current.chapterId === sentChapterId) {
        refreshSavedChats(sentChapterId).catch(() => {})
      }

      const unlocked = cleanChapterList(data.unlockedChapters) || unlockedChapters
      const skipped = cleanChapterList(data.skippedChapters) || skippedChapters
      const progressMap = data.chapterProgress || chapterProgressMap
      setUnlockedChapters(unlocked)
      setSkippedChapters(skipped)
      setChapterProgressMap(progressMap)

      // Let the player know if this question revealed something new in the Annals
      const askedNow = new Set([
        ...allAskedTopics,
        ...Object.values(progressMap).flatMap((record) => record?.askedTopics || []),
        data.topicId,
      ])
      const revealed = unlockedEntryIds(askedNow).filter((id) => !unlockedAnnalsIds.includes(id))
      if (revealed.length > 0 && !data.ending) {
        clearTimeout(annalsToastTimer.current)
        setAnnalsToast({
          titles: revealed.map((id) => annalsEntries.find((entry) => entry.id === id).title),
        })
        annalsToastTimer.current = setTimeout(() => setAnnalsToast(null), ANNALS_TOAST_LENGTH)
        // Just after the favour sound, so the two don't blur together
        setTimeout(playCoin, 450)
      }
      saveProgress({
        favour: nextFavour,
        unlockedChapters: unlocked,
        skippedChapters: skipped,
        chapterProgress: progressMap,
      })

      if (data.ending) {
        setEnding(data.ending)
        // The story ended in a chat the player has left: show the ending straight away
        if (!stillOpen) revealEnding(data.ending)
      }
    } catch (err) {
      const stillOpen = isStillOpen()
      const messageText =
        err?.name === 'AbortError'
          ? 'Request timed out: your message could not be completed in time.'
          : 'Could not send your message due to a connection or server error.'
      // Retry sends to the chat on screen, so it's only offered when that's where the question was asked
      setErrorMessage(stillOpen ? messageText : `${messageText} (It was asked in another conversation.)`)
      setFailedMessage(stillOpen ? text : '')
      if (stillOpen) {
        setFavourChange(null)
        setPortrait(neutralPortrait)
      }
    } finally {
      clearTimeout(timeoutId)
      setSending(false)
      setSendingFrom(null)
    }
  }

  /**
   * Reveal the ending screen and apply its portrait and speech.
   *
   * @param {object|null} [endingToShow=ending] Ending data to display.
   * @returns {void}
   */
  function revealEnding(endingToShow = ending) {
    if (!endingToShow) return
    clearTimeout(endingTimer.current)
    endingTimer.current = null
    setEndingRevealed(true)
    setEndingScreenOpen(true)
    setSpeech(endingToShow.speech)
    playEnding(endingToShow.id)
    setPortrait(endingPortraits[endingToShow.id] || neutralPortrait)
  }

  /**
   * Schedule automatic ending-screen reveal after Augustus finishes speaking.
   *
   * @returns {void}
   */
  function handleSpeechTyped() {
    if (!endingPending || endingTimer.current) return
    endingTimer.current = setTimeout(() => revealEnding(), ENDING_SCREEN_DELAY)
  }

  /**
   * Submit a selected suggested reply.
   *
   * @param {string} text Suggested reply text.
   * @returns {void}
   */
  function chooseReply(text) {
    submitMessage(text)
  }

  /**
   * Remove a cached conversation from browser local storage.
   *
   * @param {string} targetChapterId Chapter identifier.
   * @param {string} targetChatId Conversation identifier.
   * @returns {void}
   */
  function removeCachedChat(targetChapterId, targetChatId) {
    try {
      localStorage.removeItem(cacheKey(targetChapterId, targetChatId))
    } catch {
      // Ignore storage errors
    }
  }

  function clearLocalBrowserData() {
    const confirmed = window.confirm(
      'Clear saved application data from this browser? ' +
      'This will not delete the conversations stored on the server. ' +
      'Local saving will remain disabled until this browser tab is closed.'
    );

    if (!confirmed) return;

    try {
      // Disable local persistence for the current browser tab.
      sessionStorage.setItem(
        LOCAL_PERSISTENCE_DISABLED_KEY,
        '1'
      );

      // Remove the application's existing local data.
      Object.keys(localStorage)
        .filter((key) => key.startsWith('augustus_'))
        .forEach((key) => localStorage.removeItem(key));

    } catch {
      setSpeech('The browser could not clear its stored application data.');
      return;
    }
    
    window.location.reload();
  }

  /**
   * Reset the active chapter view to a fresh introductory conversation.
   *
   * @returns {void}
   */
  function resetActiveViewToIntro() {
    const freshChatId = createNewChatId()
    const freshMessages = [{ speaker: 'Augustus', text: introText }]

    setChatId(freshChatId)
    writeStored(activeChatKey(chapter.id), freshChatId)
    setMessages(freshMessages)
    setSpeech(introText)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setReply('')
  }

  /**
   * Confirm and delete one saved conversation.
   *
   * @param {string} targetChatId Conversation identifier.
   * @param {Event} [event] Optional triggering event.
   * @returns {Promise<void>}
   */
  async function deleteConversation(targetChatId, event) {
    if (event) event.stopPropagation()
    if (sending || !targetChatId) return
    // Ask first, so a chat isn't lost to a mis-click (R-UI-11)
    const title = savedChats.find((item) => item.chatId === targetChatId)?.title || 'this conversation'
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return

    try {
      const res = await fetch(`${API_BASE}/api/chats/${chapter.id}/${targetChatId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Delete failed')
    } catch {
      setSpeech('Could not delete that conversation because the server could not be reached.')
      return
    }

    removeCachedChat(chapter.id, targetChatId)
    const remaining = savedChats.filter((item) => item.chatId !== targetChatId)
    setSavedChats(remaining)

    if (targetChatId === chatId) {
      if (remaining.length > 0) {
        const nextChat = remaining[0]
        setChatId(nextChat.chatId)
        writeStored(activeChatKey(chapter.id), nextChat.chatId)
      } else {
        resetActiveViewToIntro()
      }
    }
  }

  /**
   * Confirm and delete every saved conversation in the current chapter.
   *
   * @returns {Promise<void>}
   */
  async function deleteAllConversations() {
    if (sending || savedChats.length === 0) return
    const confirmed = window.confirm(
      `Delete all ${savedChats.length} saved conversations in ${chapter.title}? This cannot be undone.`,
    )
    if (!confirmed) return

    try {
      const res = await fetch(`${API_BASE}/api/chats/${chapter.id}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Delete all failed')
    } catch {
      setSpeech('Could not delete conversations because the server could not be reached.')
      return
    }

    try {
      savedChats.forEach((item) => removeCachedChat(chapter.id, item.chatId))
      removeCachedChat(chapter.id, chatId)
    } catch {
      // Ignore storage errors
    }

    setSavedChats([])
    resetActiveViewToIntro()
  }

  /**
   * Start a fresh chat while retaining chapter and player progress.
   *
   * @returns {void}
   */
  function startNewConversation() {
    if (ending) return
    const nextChatId = createNewChatId()
    const freshMessages = [{ speaker: 'Augustus', text: introText }]

    setChatId(nextChatId)
    writeStored(activeChatKey(chapter.id), nextChatId)
    setMessages(freshMessages)
    setSpeech(introText)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setErrorMessage('')
    setReply('')
  }

  /**
   * Open a selected saved conversation.
   *
   * @param {string} targetChatId Conversation identifier.
   * @returns {Promise<void>}
   */
  async function openConversation(targetChatId) {
    if (targetChatId === chatId) return
    setChatId(targetChatId)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setErrorMessage('')
    setReply('')

    const local = readCachedChat(chapter.id, targetChatId)
    if (local && Array.isArray(local.messages) && local.messages.length > 0) {
      setMessages(local.messages)
      const lastAugustus = [...local.messages].reverse().find((m) => m.speaker === 'Augustus')
      if (lastAugustus?.text) setSpeech(lastAugustus.text)
    }
  }

    /**
     * Animate and switch to an unlocked chapter.
     *
     * @param {number} index Chapter array index.
     * @returns {void}
     */
    function goToChapter(index) {
      if (transition || index === chapterIndex) return
      if (!unlockedChapters.includes(index)) return
      transitionTimers.current.forEach(clearTimeout)
      transitionTimers.current = []
      const target = chapters[index]
      const targetChatId = readStored(activeChatKey(target.id)) || DEFAULT_CHAT_ID
      saveProgress({ chapterIndex: index })
      setTransition(target)
      playChapter()

      transitionTimers.current = [
        setTimeout(() => {
          const saved = chatStateFor(target.id, targetChatId)
          setChapterIndex(index)
          setChatId(targetChatId)
          setSuggestions([])
          setMessages(saved.messages)
          setSpeech(saved.speech)
          setFavourChange(null)
          setPortrait(neutralPortrait)
          setReply('')
        }, TRANSITION_SWAP_AT),
        setTimeout(() => setTransition(null), TRANSITION_LENGTH),
      ]
    }


  /**
   * Navigate to the chapter selected by the continue control.
   *
   * @returns {void}
   */
  function continueToNextChapter() {
    if (!continueChapter) return
    goToChapter(continueIndex)
  }

  /**
   * Confirm and reset all chats, favour, progress, and viewed Annals state.
   *
   * @returns {Promise<void>}
   */
  async function restartChat() {
    if (sending) return
    if (!window.confirm('Restart the story? Your chats, favour and chapter progress will be reset.')) return

    try {
      const res = await fetch(`${API_BASE}/api/progress`, { method: 'DELETE' })
      if (!res.ok) throw new Error(`Request failed with status ${res.status}`)
    } catch {
      setSpeech('The courier from the Forum could not be reached, so the story was not restarted.')
      return
    }

    try {
      Object.keys(localStorage)
        .filter((key) => key.startsWith('augustus_chat_') || key.startsWith('augustus_active_chat_'))
        .forEach((key) => localStorage.removeItem(key))
      localStorage.removeItem(PROGRESS_KEY)
      localStorage.removeItem(ANNALS_SEEN_KEY)
    } catch {
      // Ignore storage errors
    }

    setChapterIndex(0)
    setChatId(DEFAULT_CHAT_ID)
    setUnlockedChapters([0])
    setSkippedChapters([])
    setChapterProgressMap({})
    setAnnalsSeen([])
    clearTimeout(annalsToastTimer.current)
    setAnnalsToast(null)
    setSavedChats([])
    setEnding(null)
    setEndingScreenOpen(false)
    setEndingRevealed(false)
    clearTimeout(endingTimer.current)
    endingTimer.current = null
    // Already in Chapter I: keep its questions and opening line (they won't be reloaded)
    const openingLine = chapterIndex === 0 ? introText : initialMessages[0].text
    if (chapterIndex !== 0) setSuggestions([])
    setMessages([{ speaker: 'Augustus', text: openingLine }])
    setFavour(STARTING_FAVOUR)
    setSpeech(openingLine)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setReply('')
  }

  /**
   * Submit text entered in the custom reply form.
   *
   * @param {SubmitEvent} event Form submission event.
   * @returns {void}
   */
  function sendCustomReply(event) {
    event.preventDefault()
    const text = reply.trim()
    if (!text) return
    submitMessage(text)
  }

  /**
   * Open Annals state and mark currently unlocked entries as seen.
   *
   * @returns {void}
   */
  function openAnnals() {
    clearTimeout(annalsToastTimer.current)
    setAnnalsToast(null)
    setAnnalsNewIds(newAnnalsIds)
    setAnnalsSeen(unlockedAnnalsIds)
    writeStored(ANNALS_SEEN_KEY, unlockedAnnalsIds)
  }

  /**
   * Persist tutorial completion and hide the tutorial.
   *
   * @returns {void}
   */
  function closeTutorial() {
    writeStored(TUTORIAL_KEY, true)
    setTutorialOpen(false)
  }

  /**
   * Retry the most recent message that failed to send.
   *
   * @returns {void}
   */
  function retryLastMessage() {
    if (!failedMessage || sending) return
    submitMessage(failedMessage)
  }


  return (
    <div className="game-screen">
      <header className="topbar">
        <a className="wordmark" href="#conversation" aria-label="Augustus, return to conversation">
          <span className="wordmark-mark" aria-hidden="true">A</span>
          <span>ROMA <span className="wordmark-divider">/</span> AUGUSTUS</span>
        </a>
        <div className="mobile-panel-controls" aria-label="Conversation panels">
          <button
            type="button"
            className="panel-toggle"
            aria-expanded={chaptersOpen}
            onClick={() => setChaptersOpen((open) => !open)}
          >
            {chaptersOpen ? 'Hide chapters' : 'Chapters'}
          </button>
          <button
            type="button"
            className="panel-toggle"
            aria-expanded={chatLogOpen}
            onClick={() => setChatLogOpen((open) => !open)}
          >
            {chatLogOpen ? 'Hide chat log' : 'Chat log'}
          </button>
        </div>
        <div className="topbar-end">
          <p className="topbar-caption">A day in the life of Rome’s first emperor</p>
          <button
            type="button"
            className={`panel-toggle annals-button${newAnnalsIds.length > 0 ? ' has-new' : ''}`}
            onClick={openAnnals}
          >
            Annals
            <span className="annals-count">
              {unlockedAnnalsIds.length}/{annalsEntries.length}
            </span>
            {newAnnalsIds.length > 0 && (
              <span className="annals-new-dot">
                <span className="sr-only">, {newAnnalsIds.length} new</span>
              </span>
            )}
          </button>
          <button
            type="button"
            className="panel-toggle sound-toggle"
            aria-pressed={soundOn}
            aria-label="Sound effects"
            title={soundOn ? 'Sound on: click to mute' : 'Sound off: click to turn on'}
            onClick={() => {
              setMuted(soundOn)
              setSoundOn(!soundOn)
            }}
          >
            <span aria-hidden="true">{soundOn ? '🔊' : '🔇'}</span>
          </button>
          <button type="button" className="panel-toggle" data-tour="help" onClick={() => setTutorialOpen(true)}>
            <span aria-hidden="true">?</span> How to play
          </button>
          {/* Always on screen, even when the chat log panel is closed (R-UI-07) */}
          <button
            type="button"
            className="panel-toggle"
            onClick={startNewConversation}
            disabled={Boolean(ending)}
          >
            <span aria-hidden="true">+</span> New chat
          </button>
          <button type="button" className="panel-toggle" onClick={restartChat} disabled={sending}>
            <span aria-hidden="true">↺</span> Restart
          </button>
        </div>
      </header>

      <div
        className={`game-layout${chaptersOpen ? '' : ' chapters-collapsed'}${chatLogOpen ? '' : ' chat-collapsed'}`}
      >
        <aside
          id="chapter-select"
          data-tour="chapters"
          className={`side-panel chapter-panel ${chaptersOpen ? 'is-open' : ''}`}
          aria-label="Chapter selection"
        >
          <div className="panel-heading">
            <div>
              <p className="eyebrow">YOUR JOURNEY</p>
              <h2>Chapters</h2>
            </div>
            <button
              type="button"
              className="icon-toggle"
              aria-label={chaptersOpen ? 'Hide chapters' : 'Show chapters'}
              aria-expanded={chaptersOpen}
              onClick={() => setChaptersOpen((open) => !open)}
            >
              {chaptersOpen ? '‹' : '›'}
            </button>
          </div>

          <section className={`progress-card${chapterComplete ? ' is-complete' : ''}`}>
            <div className="progress-header">
              <div>
                <p className="eyebrow">CHAPTER {chapter.numeral} PROGRESS</p>
                <p className="progress-title">{chapter.title}</p>
              </div>
              <strong className="progress-percent">{chapterProgress}%</strong>
            </div>
            <div
              className="progress-segments"
              role="progressbar"
              aria-label="Chapter progress"
              aria-valuemin={0}
              aria-valuemax={chapterLength}
              aria-valuenow={progressCount}
              aria-valuetext={`${progressCount} of ${chapterLength} questions`}
            >
              {Array.from({ length: chapterLength }, (_, index) => (
                <span
                  key={index}
                  className={`progress-segment${index < progressCount ? ' is-filled' : ''}${
                    index === progressCount ? ' is-next' : ''
                  }`}
                />
              ))}
            </div>
            <p className="progress-caption">
              {chapterComplete
                ? 'Chapter complete'
                : `${progressCount} of ${chapterLength} ${isFinalChapter ? 'final ' : ''}questions · ${
                    chapterLength - progressCount
                  } to go`}
            </p>
          </section>

          {chaptersOpen && (
            <>
              <nav className="chapter-navigation" aria-label="Chapters">
                <p className="eyebrow">THE STORY</p>
                <ol className="chapter-list">
                  {chapters.map((item, index) => {
                    const isCurrent = index === chapterIndex
                    const isSkipped = skippedChapters.includes(index)
                    const isLocked = !unlockedChapters.includes(index)
                    const isDone = !isLocked && index < furthestChapterIndex
                    const isInProgress = index === furthestChapterIndex && !isCurrent
                    const rowClass = `chapter-link${isCurrent ? ' is-current' : ''}${isDone ? ' is-done' : ''}${
                      isLocked ? ' is-locked' : ''
                    }${isSkipped ? ' is-skipped' : ''}`
                    const rowContent = (
                      <>
                        <span className="chapter-number">{item.numeral}</span>
                        <span className="chapter-text">
                          <strong>{item.title}</strong>
                          <small>
                            {isSkipped
                              ? 'Closed to you: Augustus was not won over'
                              : isLocked
                                ? `Complete Chapter ${chapters[index - 1].numeral}${
                                    item.minFavour ? ` with ${item.minFavour}% favour` : ''
                                  }`
                                : item.tagline}
                          </small>
                        </span>
                        {isCurrent && <span className="chapter-status" aria-label="Current chapter">●</span>}
                        {isDone && !isCurrent && (
                          <span className="chapter-status is-done" aria-label="Completed">✓</span>
                        )}
                        {isInProgress && <span className="chapter-status" aria-label="In progress">○</span>}
                        {isLocked && !isSkipped && <span className="lock-icon" aria-label="Locked">⌑</span>}
                        {isSkipped && <span className="lock-icon" aria-label="Closed">✕</span>}
                      </>
                    )
                    return (
                      <li key={item.id}>
                        {isLocked ? (
                          <div className={rowClass} aria-disabled="true">
                            {rowContent}
                          </div>
                        ) : (
                          <button
                            type="button"
                            className={rowClass}
                            onClick={() => goToChapter(index)}
                            aria-current={isCurrent ? 'page' : undefined}
                            disabled={isCurrent || Boolean(transition)}
                            title={isCurrent ? undefined : `Go to Chapter ${item.numeral}`}
                          >
                            {rowContent}
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ol>
              </nav>
              <p className="panel-footnote">Your choices shape the fate of Rome.</p>
            </>
          )}
        </aside>

        <main id="conversation" className="conversation">
          <div className="story-heading">
            <div>
              <p className="eyebrow">
                CHAPTER {chapter.numeral} <span>·</span> {chapter.title.toUpperCase()}
              </p>
              <h1>{chapter.tagline}</h1>
            </div>
            <span className="day-marker inscription">ROMA · {STORY_YEAR}</span>
          </div>

          <div className="scene-row">
            <section className="scene-card" aria-label={chapter.sceneDescription}>
              <img key={chapter.background} className="scene-background" src={chapter.background} alt="" />
              <img className="scene-portrait" src={portrait.src} alt={portrait.alt} />
              <span className="scene-label">{chapter.location}</span>
            </section>

            <aside className="favour-pillar" data-tour="favour" aria-label={`Favour: ${favour}%, rank ${currentRank.name}`}>
              <strong className="favour-value">{favour}%</strong>
              <span
                className={`favour-badge ${
                  favourChange === null ? 'is-empty' : favourChange > 0 ? 'is-positive' : 'is-negative'
                }`}
                aria-hidden={favourChange === null}
              >
                {favourChange === null ? '0' : `${favourChange > 0 ? '+' : ''}${favourChange}`}
              </span>
              <FavourPillar favour={favour} enemyThreshold={ENEMY_THRESHOLD} />
              <p className="eyebrow favour-label">FAVOUR</p>
              <p className={`favour-rank${currentRank.name === 'Enemy' ? ' is-enemy' : ''}`}>{currentRank.name}</p>
              {nextRank && <p className="favour-next">Next: {nextRank.name} at {nextRank.min}%</p>}
            </aside>
          </div>

          <section className="speech-card" aria-live="polite">
            <div className="speaker-seal" aria-hidden="true">A</div>
            <div className="speech-body">
              <div className="speech-header">
                <p className="eyebrow">AUGUSTUS</p>
                <p
                  className={`favour-feedback ${
                    favourChange === null ? 'is-empty' : favourChange > 0 ? 'is-positive' : 'is-negative'
                  }`}
                  aria-hidden={favourChange === null}
                >
                  Favour {favourChange === null ? '0' : `${favourChange > 0 ? '+' : ''}${favourChange}`}%
                </p>
              </div>
              <TypewriterText
                key={`${messages.length}:${speech}`}
                className="speech-text"
                text={speech}
                onDone={handleSpeechTyped}
                onLetter={playVoiceBlip}
              />
            </div>
          </section>

          {endingPending ? (
            <section className="reply-section story-ended" aria-label="Augustus has finished speaking">
              <p className="eyebrow">AUGUSTUS FALLS SILENT…</p>
              <div className="story-ended-actions">
                <button type="button" className="chapter-continue" onClick={() => revealEnding()}>
                  Continue <span aria-hidden="true">›</span>
                </button>
              </div>
            </section>
          ) : ending ? (
            <section className="reply-section story-ended" aria-label="The story has ended">
              <p className="eyebrow">THE STORY HAS ENDED</p>
              <p className="story-ended-title">{ending.title}</p>
              <div className="story-ended-actions">
                <button type="button" className="chapter-continue" onClick={() => revealEnding()}>
                  See the ending
                </button>
                <button type="button" className="panel-toggle" onClick={restartChat}>
                  <span aria-hidden="true">↺</span> Begin again
                </button>
              </div>
            </section>
          ) : (
            <section
              className={sendingHere ? 'reply-section is-sending' : 'reply-section'}
              data-tour="reply"
              aria-label="Your reply"
            >
              {errorMessage && (
                <div className="error-banner" role="alert">
                  <span>{errorMessage}</span>
                  <div className="error-actions">
                    {failedMessage && (
                      <button
                        type="button"
                        className="error-retry"
                        onClick={retryLastMessage}
                        disabled={sending}
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      className="error-dismiss"
                      aria-label="Dismiss error"
                      onClick={() => {
                        setErrorMessage('')
                        setFailedMessage('')
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}


              {chapterComplete && !isFinalChapter && (
                <div
                  className={`chapter-complete-banner${nextChapterLocked || nextChapterSkipped ? ' is-blocked' : ''}`}
                >
                  <p>
                    <strong>Chapter {chapter.numeral} complete.</strong>{' '}
                    {!nextChapter
                      ? 'Your story with Augustus is complete.'
                      : nextChapterSkipped
                        ? `Augustus will not open his home to you, so Chapter ${nextChapter.numeral} is closed. Your story continues in Chapter ${continueChapter?.numeral}.`
                        : nextChapterLocked
                          ? `Chapter ${nextChapter.numeral} needs ${nextChapter.minFavour}% favour and you have ${favour}%. Win Augustus over, here or in an earlier chapter.`
                          : `You stand as a ${currentRank.name}. Keep talking, or move on when ready.`}
                  </p>
                  {continueChapter && (
                    <button
                      type="button"
                      className="chapter-continue"
                      onClick={continueToNextChapter}
                      disabled={Boolean(transition)}
                    >
                      {chatStateFor(
                        continueChapter.id,
                        readStored(activeChatKey(continueChapter.id)) || DEFAULT_CHAT_ID,
                      ).messages.some((message) => message.speaker === 'You')
                        ? 'Return to'
                        : 'Continue to'}{' '}
                      Chapter {continueChapter.numeral} <span aria-hidden="true">↗</span>
                    </button>
                  )}
                </div>
              )}
              <div className="reply-heading">
                <p className="eyebrow">WHAT WILL YOU SAY?</p>
                {/* A short reminder of how to play, always on screen (R-UI-05) */}
                <p className="reply-hint" id="reply-hint">
                  Pick a question or type your own. Each answer can raise or lower his favour.
                  Do not include personal or sensitive information. Conversations are saved.
                </p>
              </div>
              <form className="custom-reply" onSubmit={sendCustomReply}>
                <label className="sr-only" htmlFor="custom-reply-input">Ask Augustus anything</label>
                <input
                  id="custom-reply-input"
                  type="text"
                  maxLength={2000}
                  placeholder="Ask Augustus anything…"
                  aria-describedby="reply-hint"
                  value={reply}
                  onChange={(event) => setReply(event.target.value)}
                />
                <button type="submit" disabled={!reply.trim() || sending}>
                  {sendingHere ? 'Sending…' : sending ? 'Waiting…' : <>Send <span aria-hidden="true">↗</span></>}
                </button>
              </form>
              <div className="suggested-replies">
                {shownReplies.map(({ text, asked }, index) => (
                  <button
                    key={text}
                    type="button"
                    className={asked ? 'is-asked' : undefined}
                    disabled={sending}
                    onClick={() => chooseReply(text)}
                  >
                    <span className="reply-key">{index + 1}</span>
                    <span className="reply-text">{text}</span>
                    {asked && <span className="reply-asked">✓ Asked</span>}
                    <span className="reply-arrow" aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>

        <aside
          id="chat-log"
          data-tour="chat-log"
          className={`side-panel chat-panel ${chatLogOpen ? 'is-open' : ''}`}
          aria-label="Chat log"
        >
          <div className="panel-heading">
            <div>
              <p className="eyebrow">THE CONVERSATION</p>
              <h2>Chat log</h2>
            </div>
            <button
              type="button"
              className="icon-toggle"
              aria-label={chatLogOpen ? 'Hide chat log' : 'Show chat log'}
              aria-expanded={chatLogOpen}
              onClick={() => setChatLogOpen((open) => !open)}
            >
              {chatLogOpen ? '›' : '‹'}
            </button>
          </div>
          {chatLogOpen && (
            <>
              <div className="chat-sessions">
                <div className="chat-sessions-header">
                  <button
                    type="button"
                    className="panel-toggle"
                    aria-expanded={chatsListOpen}
                    onClick={() => setChatsListOpen((open) => !open)}
                  >
                    {chatsListOpen ? '▾ Saved chats' : '▸ Saved chats'}
                  </button>
                  <div className="chat-sessions-actions">
                    {savedChats.length > 0 && (
                      <button
                        type="button"
                        className="panel-toggle danger-toggle"
                        onClick={deleteAllConversations}
                        disabled={sending}
                      >
                        Delete all
                      </button>
                    )}
                    <button
                      type="button"
                      className="panel-toggle"
                      onClick={startNewConversation}
                      disabled={Boolean(ending)}
                    >
                      + New chat
                    </button>
                  </div>
                </div>

                {chatsListOpen && savedChats.length > 0 && (
                  <ul className="saved-chat-list" aria-label="Previous conversations">
                    {savedChats.map((item) => {
                      const isActive = item.chatId === chatId
                      return (
                        <li
                          key={item.chatId}
                          className={`saved-chat-row${isActive ? ' is-active' : ''}`}
                        >
                          <button
                            type="button"
                            className="saved-chat-item"
                            aria-current={isActive ? 'true' : undefined}
                            onClick={() => openConversation(item.chatId)}
                          >
                            <span className="saved-chat-title">{item.title}</span>
                            <small className="saved-chat-meta">
                              Favour {item.favour}% · {item.messageCount} msgs
                            </small>
                          </button>
                          <button
                            type="button"
                            className="delete-chat-btn"
                            aria-label={`Delete conversation: ${item.title}`}
                            title="Delete conversation"
                            disabled={sending}
                            onClick={(event) => deleteConversation(item.chatId, event)}
                          >
                            ×
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              <ol className="chat-history" ref={chatHistoryRef}>
                {chatExchanges.map((exchange, index) => (
                  <li
                    key={exchange.key}
                    className={`chat-exchange${index === 0 ? ' is-latest' : ''}`}
                  >
                    <p className="chat-exchange-label">
                      {exchange.answer?.ending
                        ? 'The end'
                        : exchange.number
                          ? `Question ${exchange.number}`
                          : 'Opening'}
                      {index === 0 && exchange.number > 0 && (
                        <span className="chat-latest-tag">Latest</span>
                      )}
                    </p>
                    {exchange.question && (
                      <p className="chat-bubble from-player">
                        <span className="sr-only">You: </span>
                        {exchange.question.text}
                      </p>
                    )}
                    {exchange.answer && (
                      <div className="chat-answer">
                        <span className="chat-seal" aria-hidden="true">A</span>
                        <p className="chat-bubble from-augustus">
                          <span className="sr-only">Augustus: </span>
                          {exchange.answer.text}
                          {typeof exchange.answer.favourChange === 'number' &&
                            exchange.answer.favourChange !== 0 && (
                              <span
                                className={`chat-favour ${
                                  exchange.answer.favourChange > 0 ? 'is-positive' : 'is-negative'
                                }`}
                              >
                                {exchange.answer.favourChange > 0 ? '+' : ''}
                                {exchange.answer.favourChange} favour
                              </span>
                            )}
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
              <div className="panel-footnote">
                <p>Every word is remembered.</p>

                <a href="/privacy.html">Privacy notice</a>
                
                <button
                  type="button"
                  className="panel-toggle"
                  onClick={clearLocalBrowserData}
                >
                  Clear this device's saved data
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      {ending && endingScreenOpen && (
        <div
          className={`ending-screen is-${ending.id}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ending-title"
        >
          <div className="ending-stage">
            <div className="ending-scene">
              <img className="ending-background" src={chapter.background} alt="" />
              {ending.id === 'exile' && (
                <>
                  <img className="ending-guard is-left" src={guardSpear} alt="A Roman guard holding a spear" />
                  <img className="ending-guard is-right" src={guardSword} alt="A Roman guard holding a sword" />
                </>
              )}
              <img
                className="ending-portrait"
                src={(endingPortraits[ending.id] || neutralPortrait).src}
                alt={(endingPortraits[ending.id] || neutralPortrait).alt}
              />
              {/* "Take this coin with my face on it" */}
              {ending.id === 'citizen' && (
                <RomanCoin
                  metal="gold"
                  size={132}
                  className="ending-coin"
                  label="The gold coin Augustus gives you, bearing his head and the words CAESAR AVGVSTVS DIVI F PATER PATRIAE"
                />
              )}
              <span className="scene-label">{chapter.location}</span>
            </div>

            <div className="ending-text">
              <p className="ending-eyebrow">THE END</p>
              <h2 id="ending-title" className="ending-title">
                {ending.title}
              </h2>
              <span className="chapter-transition-rule" aria-hidden="true" />
              <TypewriterText
                key={ending.speech}
                className="ending-speech"
                text={ending.speech}
                onLetter={playVoiceBlip}
              />
              <p className="ending-standing">
                You leave Augustus with {favour}% favour, as a {currentRank.name}.
              </p>
              <div className="ending-actions">
                <button
                  type="button"
                  className="ending-button"
                  onClick={() => setEndingScreenOpen(false)}
                >
                  Look back on the day
                </button>
                <button type="button" className="ending-button is-primary" onClick={restartChat}>
                  <span aria-hidden="true">↺</span> Begin again
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {transition && (
        <div className="chapter-transition" role="status" aria-live="assertive">
          <div className="chapter-transition-card">
            <p className="chapter-transition-eyebrow">CHAPTER {transition.numeral}</p>
            <h2 className="chapter-transition-title">{transition.title}</h2>
            <span className="chapter-transition-rule" aria-hidden="true" />
            <p className="chapter-transition-tagline">{transition.tagline}</p>
          </div>
        </div>
      )}
      {tutorialOpen && <Tutorial onClose={closeTutorial} />}
      {/* Always in the page so screen readers announce it when it fills in */}
      <div className="annals-toast-region" role="status" aria-live="polite">
        {annalsToast && (
          <div className="annals-toast">
            <RomanCoin metal="gold" size={34} />
            <div className="annals-toast-text">
              <p className="annals-toast-eyebrow">New in the Annals</p>
              <p className="annals-toast-title">{annalsToast.titles.join(', ')}</p>
            </div>
            <button type="button" className="tutorial-next" onClick={openAnnals}>
              Read
            </button>
            <button
              type="button"
              className="annals-toast-close"
              aria-label="Dismiss"
              onClick={() => {
                clearTimeout(annalsToastTimer.current)
                setAnnalsToast(null)
              }}
            >
              ×
            </button>
          </div>
        )}
      </div>

      {annalsNewIds && (
        <Annals
          askedTopics={allAskedTopics}
          newEntryIds={annalsNewIds}
          onClose={() => setAnnalsNewIds(null)}
        />
      )}
    </div>
  )
}

export default App
