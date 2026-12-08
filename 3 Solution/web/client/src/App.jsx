import { useEffect, useRef, useState } from 'react'
import './App.css'
import FavourPillar from './FavourPillar'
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

const API_BASE = 'http://localhost:3001'
const CHAT_ID = 'chat_1'
// The whole story takes place over a single day, late in Augustus' life
const STORY_YEAR = 'AD 12'
const PROGRESS_KEY = 'augustus_progress'

// The story's chapters, in order. Each one's dialogue lives in server/data/dialogue/<id>.json.
const chapters = [
  {
    id: 'chapter-1',
    numeral: 'I',
    title: 'First Light',
    tagline: 'The city awakens',
    background: forumTemple,
    location: 'THE ROMAN FORUM',
    sceneDescription: "The Roman Forum at first light",
  },
  {
    id: 'chapter-2',
    numeral: 'II',
    title: 'The Senate',
    tagline: 'Among the senators',
    background: forumTempleDay,
    location: 'THE ROMAN FORUM',
    sceneDescription: "The Roman Forum by day",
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

// Picks an expression from the list, never the same one twice in a row.
function pickPortrait(portraits, current) {
  const options = portraits.filter((portrait) => portrait !== current)
  return options[Math.floor(Math.random() * options.length)]
}

// A small, stable hash so the suggested questions look shuffled but don't change between re-renders.
function hashString(text) {
  let hash = 0
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return hash >>> 0
}

const initialMessages = [
  { speaker: 'Augustus', text: 'Salve, stranger. I am Augustus, Princeps of Rome. What would you know of my city?' },
]

function cacheKey(chapterId) {
  return `augustus_chat_${chapterId}_${CHAT_ID}`
}

function readStored(key) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeStored(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

const readCachedChat = (chapterId) => readStored(cacheKey(chapterId))
const writeCachedChat = (chapterId, data) => writeStored(cacheKey(chapterId), data)

// The player's progress across the whole story, saved in the browser:
// - chapterIndex: the chapter being viewed
// - unlockedChapters: the chapters the player can enter (earlier ones can be revisited)
// - skippedChapters: chapters closed for good because their favour requirement can't be met
// - favour: Augustus' favour, shared by every chapter (null if not saved yet)
// Favour and the chapter lists are only a display cache: the server decides them, and the page
// replaces them with the server's values as soon as it hears back. Editing them changes nothing.
function readProgress() {
  const progress = readStored(PROGRESS_KEY)
  const clampIndex = (value) => Math.min(Math.max(value, 0), chapters.length - 1)
  const chapterIndex = clampIndex(Number.isInteger(progress?.chapterIndex) ? progress.chapterIndex : 0)
  // Older saves only kept the furthest chapter reached
  const savedMax = Number.isInteger(progress?.maxChapterIndex) ? progress.maxChapterIndex : 0
  const unlockedChapters = Array.isArray(progress?.unlockedChapters)
    ? progress.unlockedChapters
    : Array.from({ length: clampIndex(Math.max(chapterIndex, savedMax)) + 1 }, (_, index) => index)
  return {
    chapterIndex,
    unlockedChapters,
    skippedChapters: Array.isArray(progress?.skippedChapters) ? progress.skippedChapters : [],
    favour: typeof progress?.favour === 'number' ? progress.favour : null,
  }
}

// Keeps only real chapter numbers from the server's lists
const cleanChapterList = (list) => (Array.isArray(list) ? list.filter((i) => Number.isInteger(i) && chapters[i]) : null)

function saveProgress(changes) {
  writeStored(PROGRESS_KEY, { ...readProgress(), ...changes })
}

// A chapter's saved conversation from the browser cache, or its opening state
function chatStateFor(chapterId) {
  const cachedChat = readCachedChat(chapterId)
  const messages =
    Array.isArray(cachedChat?.messages) && cachedChat.messages.length > 0 ? cachedChat.messages : initialMessages
  const lastAugustus = [...messages].reverse().find((message) => message.speaker === 'Augustus')
  return { messages, speech: lastAugustus?.text || initialMessages[0].text, favour: cachedChat?.favour }
}

function App() {
  const [chapterIndex, setChapterIndex] = useState(() => readProgress().chapterIndex)
  const [unlockedChapters, setUnlockedChapters] = useState(() => readProgress().unlockedChapters)
  const [skippedChapters, setSkippedChapters] = useState(() => readProgress().skippedChapters)
  const furthestChapterIndex = Math.max(0, ...unlockedChapters)
  const chapter = chapters[chapterIndex]
  const nextChapter = chapters[chapterIndex + 1]

  const [chaptersOpen, setChaptersOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [chatLogOpen, setChatLogOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [favour, setFavour] = useState(() => {
    const saved = readProgress().favour
    if (saved !== null) return saved
    // Older saves kept favour only in the chapter's chat
    const chapterFavour = chatStateFor(chapter.id).favour
    return typeof chapterFavour === 'number' ? chapterFavour : STARTING_FAVOUR
  })
  const [messages, setMessages] = useState(() => chatStateFor(chapter.id).messages)
  const [reply, setReply] = useState('')
  const [speech, setSpeech] = useState(() => chatStateFor(chapter.id).speech)
  const [favourChange, setFavourChange] = useState(null)
  const [portrait, setPortrait] = useState(neutralPortrait)
  const [sending, setSending] = useState(false)
  // Scripted questions from the server's dialogue file: { text, tone: 'raise' | 'lower', topicId }
  const [suggestions, setSuggestions] = useState([])
  // The chapter shown on the title card while moving between chapters, or null
  const [transition, setTransition] = useState(null)
  const transitionTimers = useRef([])
  // The ending the player reached ({ id, title, speech }), or null while the story is still going
  const [ending, setEnding] = useState(null)
  const [endingScreenOpen, setEndingScreenOpen] = useState(false)
  // False while the player is still reading his last answer; the ending text stays hidden until then
  const [endingRevealed, setEndingRevealed] = useState(false)
  const endingTimer = useRef(null)
  const endingPending = Boolean(ending) && !endingRevealed

  const exchanges = messages.filter((message) => message.speaker === 'You').length
  const rankIndex = favourRanks.findLastIndex((rank) => favour >= rank.min)
  const currentRank = favourRanks[rankIndex]
  const nextRank = favourRanks[rankIndex + 1]

  // Offer one question from each pool, picked afresh every turn so the conversation doesn't follow a
  // fixed order. Unasked questions come first; once a pool is used up its old questions return,
  // marked as asked. A question counts as asked if its topic came up, clicked or typed.
  const playerMessages = messages.filter((message) => message.speaker === 'You')
  const askedTopicIds = new Set(playerMessages.map((message) => message.topicId).filter(Boolean))
  const askedTexts = new Set(playerMessages.map((message) => message.text.trim().toLowerCase()))
  const isAsked = (item) => askedTopicIds.has(item.topicId) || askedTexts.has(item.text.trim().toLowerCase())

  // Normal chapters finish after CHAPTER_LENGTH questions. The final chapter instead counts its
  // final questions, and asking the last of them ends the story.
  const isFinalChapter = chapterIndex === chapters.length - 1
  const chapterLength = isFinalChapter && suggestions.length > 0 ? suggestions.length : CHAPTER_LENGTH
  const progressCount = Math.min(
    isFinalChapter && suggestions.length > 0 ? suggestions.filter(isAsked).length : exchanges,
    chapterLength,
  )
  const chapterProgress = Math.round((progressCount / chapterLength) * 100)
  const chapterComplete = progressCount >= chapterLength
  // This chapter is done but the next one needs more favour (the server decides; this is for the message)
  const nextChapterSkipped = skippedChapters.includes(chapterIndex + 1)
  const nextChapterLocked =
    Boolean(nextChapter?.minFavour) &&
    chapterComplete &&
    !unlockedChapters.includes(chapterIndex + 1) &&
    !nextChapterSkipped
  // Where "Continue" goes: the next open chapter, jumping over any that were skipped
  const continueIndex = unlockedChapters.filter((index) => index > chapterIndex).sort((a, b) => a - b)[0]
  const continueChapter = chapters[continueIndex]
  // Pair each question with Augustus' answer for the chat log, newest first
  const chatExchanges = []
  messages.forEach((message, index) => {
    if (message.ending && !endingRevealed) return
    if (message.speaker === 'You') {
      chatExchanges.push({ key: index, number: chatExchanges.filter((e) => e.question).length + 1, question: message })
    } else {
      const last = chatExchanges.at(-1)
      if (last?.question && !last.answer) last.answer = message
      else chatExchanges.push({ key: index, number: 0, answer: message })
    }
  })
  chatExchanges.reverse()

  const turnSeed = `${chapter.id}:${exchanges}`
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
  // Swap sides on some turns so the favour-raising question isn't always first
  if (hashString(turnSeed) % 2 === 1) shownReplies.reverse()

  useEffect(() => {
    const mobileBreakpoint = window.matchMedia('(max-width: 700px)')
    const updatePanels = (event) => {
      setChaptersOpen(!event.matches)
      setChatLogOpen(!event.matches)
    }

    mobileBreakpoint.addEventListener('change', updatePanels)
    return () => mobileBreakpoint.removeEventListener('change', updatePanels)
  }, [])

  // Load the player's favour and unlocked chapters from the server, which is the only source of truth
  useEffect(() => {
    let ignore = false

    async function loadProgressFromServer() {
      try {
        const res = await fetch(`${API_BASE}/api/progress/${CHAT_ID}`)
        if (!res.ok) return
        const data = await res.json()
        if (ignore) return
        if (typeof data.favour === 'number') setFavour(data.favour)
        // A finished story stays finished after reloading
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
          // If the browser was on a chapter that isn't really open, move to the furthest open one
          if (!unlocked.includes(readProgress().chapterIndex)) {
            const furthest = Math.max(0, ...unlocked)
            const saved = chatStateFor(chapters[furthest].id)
            setChapterIndex(furthest)
            setMessages(saved.messages)
            setSpeech(saved.speech)
            saveProgress({ chapterIndex: furthest })
          }
          saveProgress({ unlockedChapters: unlocked, skippedChapters: skipped, favour: data.favour })
        }
      } catch {
        // Keep the cached values until the server can be reached
      }
    }

    loadProgressFromServer()
    return () => {
      ignore = true
    }
  }, [])

  // Stop any running chapter transition or ending timer if the page is closed mid-way
  useEffect(
    () => () => {
      transitionTimers.current.forEach(clearTimeout)
      clearTimeout(endingTimer.current)
    },
    [],
  )

  // Load the chapter's scripted questions from the backend.
  useEffect(() => {
    let ignore = false

    async function loadSuggestions() {
      try {
        const res = await fetch(`${API_BASE}/api/dialogue/${chapter.id}/suggestions`)
        if (!res.ok) return
        const data = await res.json()
        if (ignore) return
        if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions)

        // Use this chapter's own opening line if the conversation hasn't started yet
        if (data.openingLine) {
          setMessages((current) =>
            current.every((message) => message.speaker === 'Augustus')
              ? [{ speaker: 'Augustus', text: data.openingLine }]
              : current,
          )
          setSpeech((current) => (current === initialMessages[0].text ? data.openingLine : current))
        }
      } catch {
        // No suggestions if the server isn't reachable; typed questions still show the error message
      }
    }

    loadSuggestions()
    return () => {
      ignore = true
    }
  }, [chapter.id])

  // Fetch saved chat from the backend on load if it exists.
  useEffect(() => {
    let ignore = false

    async function loadChatFromServer() {
      try {
        const res = await fetch(`${API_BASE}/api/chats/${chapter.id}/${CHAT_ID}`)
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
        // Favour isn't taken from the chat file: it's shared across chapters and kept in the progress save
        writeCachedChat(chapter.id, {
          favour: typeof data.favour === 'number' ? data.favour : STARTING_FAVOUR,
          messages: Array.isArray(data.messages) ? data.messages : initialMessages,
        })
      } catch {
        // Stay on cached or default state if server isn't reachable yet
      }
    }

    loadChatFromServer()
    return () => {
      ignore = true
    }
  }, [chapter.id])

  async function submitMessage(text) {
    if (!text || sending || ending) return
    setSending(true)

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId: chapter.id,
          chatId: CHAT_ID,
          message: text,
        }),
      })

      if (!res.ok) {
        // The story already ended (for example in another tab): show that ending
        const error = await res.json().catch(() => null)
        if (error?.ending) {
          setEnding(error.ending)
          revealEnding(error.ending)
          return
        }
        throw new Error(`Request failed with status ${res.status}`)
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

      setMessages(nextMessages)
      setSpeech(data.speech)
      setFavour(nextFavour)
      setFavourChange(delta === 0 ? null : delta)

      if (delta > 0) {
        setPortrait(pickPortrait(pleasedPortraits, portrait))
      } else if (delta < 0) {
        setPortrait(pickPortrait(displeasedPortraits, portrait))
      } else {
        setPortrait(neutralPortrait)
      }

      writeCachedChat(chapter.id, {
        favour: nextFavour,
        messages: nextMessages,
      })
      // The server decides when the next chapter unlocks (after enough questions here)
      // (or skips one whose favour requirement can no longer be met)
      const unlocked = cleanChapterList(data.unlockedChapters) || unlockedChapters
      const skipped = cleanChapterList(data.skippedChapters) || skippedChapters
      setUnlockedChapters(unlocked)
      setSkippedChapters(skipped)
      saveProgress({ favour: nextFavour, unlockedChapters: unlocked, skippedChapters: skipped })

      // The story has ended. Augustus' answer to this question still types out as normal; the
      // ending screen opens once it has finished and the player has had a moment to read it.
      if (data.ending) setEnding(data.ending)
    } catch {
      const fallbackText = 'The courier from the Forum could not be reached. Check that the server is running.'
      setSpeech(fallbackText)
      setFavourChange(null)
      setPortrait(neutralPortrait)
    } finally {
      setSending(false)
    }
  }

  // Show the ending: switch to Augustus' ending face and closing words, then open the ending screen
  function revealEnding(endingToShow = ending) {
    if (!endingToShow) return
    clearTimeout(endingTimer.current)
    endingTimer.current = null
    setEndingRevealed(true)
    setEndingScreenOpen(true)
    setSpeech(endingToShow.speech)
    setPortrait(endingPortraits[endingToShow.id] || neutralPortrait)
  }

  // Called when Augustus finishes typing a line. If the story has just ended, give the player
  // time to read his last answer, then open the ending.
  function handleSpeechTyped() {
    if (!endingPending || endingTimer.current) return
    endingTimer.current = setTimeout(() => revealEnding(), ENDING_SCREEN_DELAY)
  }

  function chooseReply(text) {
    submitMessage(text)
  }

  // Switch to any unlocked chapter, earlier or later. Plays the title-card transition and swaps
  // the chapter while the screen is covered. Favour carries over.
  function goToChapter(index) {
    if (transition || sending || index === chapterIndex) return
    if (!unlockedChapters.includes(index)) return
    const target = chapters[index]
    saveProgress({ chapterIndex: index })
    setTransition(target)

    transitionTimers.current = [
      setTimeout(() => {
        const saved = chatStateFor(target.id)
        setChapterIndex(index)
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

  // Go to the next open chapter, once the server has unlocked it (skipping any closed chapter)
  function continueToNextChapter() {
    if (!continueChapter) return
    goToChapter(continueIndex)
  }

  // Wipe every chapter's chat (server files and browser cache) and start the story again from Chapter I.
  async function restartChat() {
    if (sending) return
    if (!window.confirm('Restart the story? Your chats, favour and chapter progress will be reset.')) return

    try {
      // One reset for the whole story, so favour and every chapter's questions are cleared together
      const res = await fetch(`${API_BASE}/api/progress/${CHAT_ID}`, { method: 'DELETE' })
      if (!res.ok) throw new Error(`Request failed with status ${res.status}`)
    } catch {
      setSpeech('The courier from the Forum could not be reached, so the story was not restarted.')
      return
    }

    try {
      chapters.forEach((item) => localStorage.removeItem(cacheKey(item.id)))
      localStorage.removeItem(PROGRESS_KEY)
    } catch {
      // Ignore storage errors
    }

    setChapterIndex(0)
    setUnlockedChapters([0])
    setSkippedChapters([])
    setEnding(null)
    setEndingScreenOpen(false)
    setEndingRevealed(false)
    clearTimeout(endingTimer.current)
    endingTimer.current = null
    setSuggestions([])
    setMessages(initialMessages)
    setFavour(STARTING_FAVOUR)
    setSpeech(initialMessages[0].text)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setReply('')
  }

  function sendCustomReply(event) {
    event.preventDefault()
    const text = reply.trim()
    if (!text) return
    setReply('')
    submitMessage(text)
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
            {/* One segment per question, so players can see exactly how many are left */}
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
                          // Unlocked chapters can be revisited at any time
                          <button
                            type="button"
                            className={rowClass}
                            onClick={() => goToChapter(index)}
                            aria-current={isCurrent ? 'page' : undefined}
                            disabled={isCurrent || sending || Boolean(transition)}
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
            <span className="day-marker">ROMA · {STORY_YEAR}</span>
          </div>

          <div className="scene-row">
            <section className="scene-card" aria-label={chapter.sceneDescription}>
              {/* key makes the image re-mount, so it fades in when the chapter's background changes */}
              <img key={chapter.background} className="scene-background" src={chapter.background} alt="" />
              <img className="scene-portrait" src={portrait.src} alt={portrait.alt} />
              <span className="scene-label">{chapter.location}</span>
            </section>

            <aside className="favour-pillar" aria-label={`Favour: ${favour}%, rank ${currentRank.name}`}>
              <strong className="favour-value">{favour}%</strong>
              {/* Always rendered so the pillar keeps its height; hidden when there is no change. */}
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
                {/* Always rendered so the layout doesn't shift; hidden when there is no change. */}
                <p
                  className={`favour-feedback ${
                    favourChange === null ? 'is-empty' : favourChange > 0 ? 'is-positive' : 'is-negative'
                  }`}
                  aria-hidden={favourChange === null}
                >
                  Favour {favourChange === null ? '0' : `${favourChange > 0 ? '+' : ''}${favourChange}`}%
                </p>
              </div>
              {/* Keyed by message count too, so a repeated line still types out again */}
              <TypewriterText
                key={`${messages.length}:${speech}`}
                className="speech-text"
                text={speech}
                onDone={handleSpeechTyped}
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
          <section className="reply-section" aria-label="Your reply">
            {/* Once the chapter's questions are done, players can keep talking or move on when ready */}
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
                    disabled={Boolean(transition) || sending}
                  >
                    {chatStateFor(continueChapter.id).messages.some((message) => message.speaker === 'You')
                      ? 'Return to'
                      : 'Continue to'}{' '}
                    Chapter{' '}
                    {continueChapter.numeral} <span aria-hidden="true">↗</span>
                  </button>
                )}
              </div>
            )}
            <p className="eyebrow">WHAT WILL YOU SAY?</p>
            <form className="custom-reply" onSubmit={sendCustomReply}>
              <label className="visually-hidden" htmlFor="custom-reply-input">Ask Augustus anything</label>
              <input
                id="custom-reply-input"
                type="text"
                placeholder="Ask Augustus anything…"
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                disabled={sending}
              />
              <button type="submit" disabled={!reply.trim() || sending}>
                Send <span aria-hidden="true">↗</span>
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
                  {/* Questions return once all new ones are used; asking again won't change favour */}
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
              {/* Each question and its answer form one exchange; the newest exchange is at the top */}
              <ol className="chat-history">
                {chatExchanges.map((exchange, index) => (
                  <li
                    key={exchange.key}
                    className={`chat-exchange${index === 0 ? ' is-latest' : ''}`}
                  >
                    <p className="chat-exchange-label">
                      {exchange.answer?.ending ? 'The end' : exchange.number ? `Question ${exchange.number}` : 'Opening'}
                      {index === 0 && exchange.number > 0 && <span className="chat-latest-tag">Latest</span>}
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
                          {typeof exchange.answer.favourChange === 'number' && exchange.answer.favourChange !== 0 && (
                            <span
                              className={`chat-favour ${exchange.answer.favourChange > 0 ? 'is-positive' : 'is-negative'}`}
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
              <p className="panel-footnote">Every word is remembered.</p>
            </>
          )}
        </aside>
      </div>

      {/* The ending: Augustus' scene enlarged in front of the page, which stays visible but dimmed */}
      {ending && endingScreenOpen && (
        <div className={`ending-screen is-${ending.id}`} role="dialog" aria-modal="true" aria-labelledby="ending-title">
          <div className="ending-stage">
            <div className="ending-scene">
              <img className="ending-background" src={chapter.background} alt="" />
              {/* In exile, two guards stand ready to take the player to the harbour */}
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
              <span className="scene-label">{chapter.location}</span>
            </div>

            <div className="ending-text">
              <p className="ending-eyebrow">THE END</p>
              <h2 id="ending-title" className="ending-title">
                {ending.title}
              </h2>
              <span className="chapter-transition-rule" aria-hidden="true" />
              <TypewriterText key={ending.speech} className="ending-speech" text={ending.speech} />
              <p className="ending-standing">
                You leave Augustus with {favour}% favour, as a {currentRank.name}.
              </p>
              <div className="ending-actions">
                <button type="button" className="ending-button" onClick={() => setEndingScreenOpen(false)}>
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
    </div>
  )
}

export default App