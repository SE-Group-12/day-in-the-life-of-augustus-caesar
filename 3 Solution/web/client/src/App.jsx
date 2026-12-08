import { useEffect, useRef, useState } from 'react'
import './App.css'
import FavourPillar from './FavourPillar'
import forumTemple from './assets/forum-temple.png'
import forumTempleDay from './assets/forum-temple-day.png'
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

const API_BASE = 'http://localhost:3001'
const DEFAULT_CHAT_ID = 'chat_1'
const PROGRESS_KEY = 'augustus_progress'

// The story's chapters, in order. Each one's dialogue lives in server/data/dialogue/<id>.json.
const chapters = [
  { id: 'chapter-1', numeral: 'I', title: 'First Light', tagline: 'The city awakens', background: forumTemple },
  { id: 'chapter-2', numeral: 'II', title: 'The Senate', tagline: 'Among the senators', background: forumTempleDay },
  // Chapters III and IV reuse the daytime scene until they have their own
  { id: 'chapter-3', numeral: 'III', title: 'Bread and circuses', tagline: 'The games of the people', background: forumTempleDay },
  { id: 'chapter-4', numeral: 'IV', title: 'Legacy', tagline: 'What Rome remembers', background: forumTempleDay },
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
  { name: 'Friend of Caesar', min: 75 },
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

function createNewChatId() {
  return `chat_${Date.now()}`
}

function activeChatKey(chapterId) {
  return `augustus_active_chat_${chapterId}`
}

function cacheKey(chapterId, chatId) {
  return `augustus_chat_${chapterId}_${chatId}`
}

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

const readCachedChat = (chapterId, chatId) => readStored(cacheKey(chapterId, chatId))
const writeCachedChat = (chapterId, chatId, data) => writeStored(cacheKey(chapterId, chatId), data)

// Which chapter the player is on, and the favour they carried into it.
function readProgress() {
  const progress = readStored(PROGRESS_KEY)
  const chapterIndex = Number.isInteger(progress?.chapterIndex) ? progress.chapterIndex : 0
  return {
    chapterIndex: Math.min(Math.max(chapterIndex, 0), chapters.length - 1),
    favour: typeof progress?.favour === 'number' ? progress.favour : STARTING_FAVOUR,
  }
}

function App() {
  const [chapterIndex, setChapterIndex] = useState(() => readProgress().chapterIndex)
  const chapter = chapters[chapterIndex]
  const nextChapter = chapters[chapterIndex + 1]
  const [chatId, setChatId] = useState(
    () => readStored(activeChatKey(chapter.id)) || DEFAULT_CHAT_ID,
  )
  const [savedChats, setSavedChats] = useState([])
  const [introText, setIntroText] = useState(initialMessages[0].text)

  const cached = readCachedChat(chapter.id, chatId)

  const [chaptersOpen, setChaptersOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [chatLogOpen, setChatLogOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [chatsListOpen, setChatsListOpen] = useState(true)

  const [favour, setFavour] = useState(() =>
    typeof cached?.favour === 'number' ? cached.favour : readProgress().favour,
  )
  const [messages, setMessages] = useState(() =>
    Array.isArray(cached?.messages) && cached.messages.length > 0
      ? cached.messages
      : initialMessages,
  )
  const [reply, setReply] = useState('')
  const [speech, setSpeech] = useState(() => {
    if (Array.isArray(cached?.messages) && cached.messages.length > 0) {
      const lastAugustus = [...cached.messages].reverse().find((m) => m.speaker === 'Augustus')
      if (lastAugustus?.text) return lastAugustus.text
    }
    return initialMessages[0].text
  })
  const [favourChange, setFavourChange] = useState(null)
  const [portrait, setPortrait] = useState(neutralPortrait)
  const [sending, setSending] = useState(false)
  // Scripted questions from the server's dialogue file: { text, tone: 'raise' | 'lower', topicId }
  const [suggestions, setSuggestions] = useState([])
  // The chapter shown on the title card while moving between chapters, or null
  const [transition, setTransition] = useState(null)
  const transitionTimers = useRef([])
  const chatHistoryRef = useRef(null)

  useEffect(() => {
    if (!chatLogOpen || !chatHistoryRef.current) return
    chatHistoryRef.current.scrollTop = 0
  }, [messages.length, chatLogOpen])

  const exchanges = messages.filter((message) => message.speaker === 'You').length
  const chapterProgress = Math.min(100, Math.round((exchanges / CHAPTER_LENGTH) * 100))
  const chapterComplete = exchanges >= CHAPTER_LENGTH
  const rankIndex = favourRanks.findLastIndex((rank) => favour >= rank.min)
  const currentRank = favourRanks[rankIndex]
  const nextRank = favourRanks[rankIndex + 1]

  // Offer one unasked question from each pool, picked afresh every turn so the conversation doesn't
  // follow a fixed order. A question counts as asked if its topic came up, clicked or typed.
  const playerMessages = messages.filter((message) => message.speaker === 'You')
  const askedTopicIds = new Set(playerMessages.map((message) => message.topicId).filter(Boolean))
  const askedTexts = new Set(playerMessages.map((message) => message.text.trim().toLowerCase()))
  const isAsked = (item) => askedTopicIds.has(item.topicId) || askedTexts.has(item.text.trim().toLowerCase())
  const turnSeed = `${chapter.id}:${exchanges}`
  const nextQuestion = (tone) =>
    suggestions
      .filter((item) => item.tone === tone && !isAsked(item))
      .sort((a, b) => hashString(`${turnSeed}:${a.text}`) - hashString(`${turnSeed}:${b.text}`))[0]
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

  // Stop any running chapter transition if the page is closed mid-way
  useEffect(() => () => transitionTimers.current.forEach(clearTimeout), [])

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
          setIntroText(data.openingLine)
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


  async function refreshSavedChats(targetChapterId = chapter.id) {
    try {
      const res = await fetch(`${API_BASE}/api/chats/${targetChapterId}`)
      if (!res.ok) return []
      const data = await res.json()
      const list = Array.isArray(data.chats) ? data.chats : []
      setSavedChats(list)
      return list
    } catch {
      return []
    }
  }


  // Fetch saved chat from the backend on load if it exists.
  useEffect(() => {
    let ignore = false

    async function loadChapterState() {
      writeStored(activeChatKey(chapter.id), chatId)

      const list = await refreshSavedChats(chapter.id)
      if (ignore) return

      const isSaved = list.some((item) => item.chatId === chatId)
      if (!isSaved && chatId !== DEFAULT_CHAT_ID) return

      try {
        const res = await fetch(`${API_BASE}/api/chats/${chapter.id}/${chatId}`)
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
        if (typeof data.favour === 'number') {
          setFavour(data.favour)
        }
        writeCachedChat(chapter.id, chatId, {
          favour: typeof data.favour === 'number' ? data.favour : STARTING_FAVOUR,
          messages: Array.isArray(data.messages) ? data.messages : initialMessages,
        })
      } catch {
        // Stay on cached or default state if server isn't reachable yet
      }
    }

    loadChapterState()

    return () => {
      ignore = true
    }
  }, [chapter.id, chatId])

  async function submitMessage(text) {
    if (!text || sending || chapterComplete) return
    setSending(true)

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId: chapter.id,
          chatId,
          message: text,
          startingFavour: favour,
        }),
      })

      if (!res.ok) {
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

      writeCachedChat(chapter.id, chatId, {
        favour: nextFavour,
        messages: nextMessages,
      })
      refreshSavedChats(chapter.id)
    } catch {
      const fallbackText = 'The courier from the Forum could not be reached. Check that the server is running.'
      setSpeech(fallbackText)
      setFavourChange(null)
      setPortrait(neutralPortrait)
    } finally {
      setSending(false)
    }
  }

  function chooseReply(text) {
    submitMessage(text)
  }

  function removeCachedChat(chapterId, targetChatId) {
    try {
      localStorage.removeItem(cacheKey(chapterId, targetChatId))
    } catch {
      // Ignore storage errors
    }
  }

  function resetActiveViewToIntro() {
    const freshChatId = createNewChatId()
    const freshMessages = [{ speaker: 'Augustus', text: introText }]

    setChatId(freshChatId)
    writeStored(activeChatKey(chapter.id), freshChatId)
    setMessages(freshMessages)
    setSpeech(introText)
    setFavour(STARTING_FAVOUR)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setReply('')
  }

  async function deleteConversation(targetChatId, event) {
    if (event) event.stopPropagation()
    if (sending || !targetChatId) return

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

  // Move on to the next chapter once this one is complete. Favour carries over.
  // Plays the title-card transition and swaps the chapter while the screen is covered.
  function continueToNextChapter() {
    if (!nextChapter || transition) return
    const nextIndex = chapterIndex + 1
    const nextChatId = createNewChatId()
    const freshMessages = [{ speaker: 'Augustus', text: initialMessages[0].text }]

    writeStored(PROGRESS_KEY, { chapterIndex: nextIndex, favour })
    writeStored(activeChatKey(nextChapter.id), nextChatId)
    writeCachedChat(nextChapter.id, nextChatId, {
      favour,
      messages: freshMessages,
    })

    setTransition(nextChapter)

    transitionTimers.current = [
      setTimeout(() => {
        setChapterIndex(nextIndex)
        setChatId(nextChatId)
        setSuggestions([])
        setMessages(freshMessages)
        setFavour(favour)
        setSpeech(freshMessages[0].text)
        setFavourChange(null)
        setPortrait(neutralPortrait)
        setReply('')
      }, TRANSITION_SWAP_AT),
      setTimeout(() => setTransition(null), TRANSITION_LENGTH),
    ]
  }

  function startNewConversation() {
    if (sending) return
    const nextChatId = createNewChatId()
    const freshMessages = [{ speaker: 'Augustus', text: introText }]

    setChatId(nextChatId)
    writeStored(activeChatKey(chapter.id), nextChatId)
    setMessages(freshMessages)
    setSpeech(introText)
    setFavour(STARTING_FAVOUR)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setReply('')
  }

  async function openConversation(targetChatId) {
    if (sending || targetChatId === chatId) return
    setChatId(targetChatId)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setReply('')

    const local = readCachedChat(chapter.id, targetChatId)
    if (local && Array.isArray(local.messages) && local.messages.length > 0) {
      setMessages(local.messages)
      const lastAugustus = [...local.messages].reverse().find((m) => m.speaker === 'Augustus')
      if (lastAugustus?.text) setSpeech(lastAugustus.text)
      if (typeof local.favour === 'number') setFavour(local.favour)
    }
  }

  // Wipe every chapter's chat (server files and browser cache) and start the story again from Chapter I.
  async function restartChat() {
    if (sending) return
    if (!window.confirm('Restart the story? Your chats, favour and chapter progress will be reset.')) return

    try {
      const results = await Promise.all(
        chapters.map((item) =>
          fetch(`${API_BASE}/api/chats/${item.id}/${chatId}`, { method: 'DELETE' }),
        ),
      )
      if (results.some((res) => !res.ok)) throw new Error('Restart failed')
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

          <section className="progress-card" aria-label={`Chapter progress: ${chapterProgress}%`}>
            <div className="progress-copy">
              <span>Chapter progress</span>
              <strong>{chapterProgress}%</strong>
            </div>
            <progress className="progress-track" value={chapterProgress} max="100" aria-label="Chapter progress">
              {chapterProgress}%
            </progress>
            <p>{Math.min(exchanges, CHAPTER_LENGTH)} of {CHAPTER_LENGTH} questions</p>
          </section>

          {chaptersOpen && (
            <>
              <nav className="chapter-navigation" aria-label="Chapters">
                <p className="eyebrow">THE STORY</p>
                <ol className="chapter-list">
                  {chapters.map((item, index) => {
                    const isCurrent = index === chapterIndex
                    const isDone = index < chapterIndex
                    return (
                      <li key={item.id}>
                        <a
                          className={`chapter-link${isCurrent ? ' is-current' : ''}`}
                          href="#conversation"
                          aria-current={isCurrent ? 'page' : undefined}
                        >
                          <span className="chapter-number">{item.numeral}</span>
                          <span>
                            <strong>{item.title}</strong>
                            <small>
                              {isCurrent || isDone ? item.tagline : `Complete Chapter ${chapters[index - 1].numeral}`}
                            </small>
                          </span>
                          {isCurrent && <span className="chapter-status" aria-label="Current chapter">●</span>}
                          {isDone && <span className="chapter-status" aria-label="Completed">✓</span>}
                          {index > chapterIndex && <span className="lock-icon" aria-label="Locked">⌑</span>}
                        </a>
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
            <span className="day-marker">ROMA · 27 BCE</span>
          </div>

          <div className="scene-row">
            <section className="scene-card" aria-label="The Roman Forum at dawn">
              {/* key makes the image re-mount, so it fades in when the chapter's background changes */}
              <img key={chapter.background} className="scene-background" src={chapter.background} alt="" />
              <img className="scene-portrait" src={portrait.src} alt={portrait.alt} />
              <span className="scene-label">THE ROMAN FORUM</span>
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
              <p className="speech-text">{speech}</p>
            </div>
          </section>

          {chapterComplete ? (
            <section className="reply-section chapter-complete" aria-label="Chapter complete">
              <p className="eyebrow">CHAPTER {chapter.numeral} COMPLETE</p>
              <p className="chapter-complete-summary">
                You leave Augustus as a <strong>{currentRank.name}</strong> with {favour}% favour.
              </p>
              {nextChapter ? (
                <button
                  type="button"
                  className="chapter-continue"
                  onClick={continueToNextChapter}
                  disabled={Boolean(transition)}
                >
                  Continue to Chapter {nextChapter.numeral}: {nextChapter.title} <span aria-hidden="true">↗</span>
                </button>
              ) : (
                <p className="chapter-complete-summary">Your story with Augustus is complete. Restart to play again.</p>
              )}
            </section>
          ) : (
          <section className="reply-section" aria-label="Your reply">
            <p className="eyebrow">WHAT WILL YOU SAY?</p>
            <form className="custom-reply" onSubmit={sendCustomReply}>
              <label className="visually-hidden" htmlFor="custom-reply-input">Ask Augustus anything</label>
              <input
                id="custom-reply-input"
                type="text"
                placeholder="Ask Augustus anything…"
                value={reply}
                onChange={(event) => setReply(event.target.value)}
              />
              <button type="submit" disabled={!reply.trim() || sending}>
                Send <span aria-hidden="true">↗</span>
              </button>
            </form>
            <div className="suggested-replies">
              {shownReplies.map(({ text }, index) => (
                <button
                  key={text}
                  type="button"
                  disabled={sending}
                  onClick={() => chooseReply(text)}
                >
                  <span className="reply-key">{index + 1}</span>
                  {text}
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
                      disabled={sending}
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

              <div className="chat-history" ref={chatHistoryRef} aria-live="polite">
                {messages
                  .map((message, index) => ({ message, index }))
                  .reverse()
                  .map(({ message, index }) => (
                    <article
                      className={`chat-message ${message.speaker === 'You' ? 'from-player' : ''}`}
                      key={`${index}-${message.speaker}`}
                    >
                      <p className="eyebrow">{message.speaker}</p>
                      <p>{message.text}</p>
                    </article>
                  ))}
              </div>
              <p className="panel-footnote">Your conversation is kept here.</p>
            </>
          )}
        </aside>
      </div>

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