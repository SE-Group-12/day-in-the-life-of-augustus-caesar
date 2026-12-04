import { useEffect, useState } from 'react'
import './App.css'
import FavourPillar from './FavourPillar'
import forumTemple from './assets/forum-temple.png'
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
const CHAPTER_ID = 'chapter-1'
const CHAT_ID = 'chat_1'
const CACHE_KEY = `augustus_chat_${CHAPTER_ID}_${CHAT_ID}`

const suggestedReplies = [
  { text: 'What is your greatest ambition?', change: 5 },
  { text: 'How do you keep the Senate in line?', change: -5 },
]

// Number of exchanges that make up one chapter.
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

// Picks an expression from the list, never the same one twice in a row.
function pickPortrait(portraits, current) {
  const options = portraits.filter((portrait) => portrait !== current)
  return options[Math.floor(Math.random() * options.length)]
}

const initialMessages = [
  { speaker: 'Augustus', text: 'Rome is changing. Tell me, what would you know of my city?' },
]

function readCachedChat() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function writeCachedChat(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function App() {
  const cached = readCachedChat()

  const [chaptersOpen, setChaptersOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [chatLogOpen, setChatLogOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [favour, setFavour] = useState(() =>
    typeof cached?.favour === 'number' ? cached.favour : STARTING_FAVOUR,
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
  const [source, setSource] = useState('')
  const [favourChange, setFavourChange] = useState(null)
  const [portrait, setPortrait] = useState(neutralPortrait)
  const [sending, setSending] = useState(false)

  const exchanges = messages.filter((message) => message.speaker === 'You').length
  const chapterProgress = Math.min(100, Math.round((exchanges / CHAPTER_LENGTH) * 100))
  const rankIndex = favourRanks.findLastIndex((rank) => favour >= rank.min)
  const currentRank = favourRanks[rankIndex]
  const nextRank = favourRanks[rankIndex + 1]

  useEffect(() => {
    const mobileBreakpoint = window.matchMedia('(max-width: 700px)')
    const updatePanels = (event) => {
      setChaptersOpen(!event.matches)
      setChatLogOpen(!event.matches)
    }

    mobileBreakpoint.addEventListener('change', updatePanels)
    return () => mobileBreakpoint.removeEventListener('change', updatePanels)
  }, [])

  // Fetch saved chat from the backend on load if it exists.
  useEffect(() => {
    let ignore = false

    async function loadChatFromServer() {
      try {
        const res = await fetch(`${API_BASE}/api/chats/${CHAPTER_ID}/${CHAT_ID}`)
        if (!res.ok) return
        const data = await res.json()
        if (ignore) return

        if (Array.isArray(data.messages) && data.messages.length > 0) {
          setMessages(data.messages)
          const lastAugustus = [...data.messages].reverse().find((m) => m.speaker === 'Augustus')
          if (lastAugustus?.text) {
            setSpeech(lastAugustus.text)
            if (lastAugustus.source) setSource(lastAugustus.source)
          }
        }
        if (typeof data.favour === 'number') {
          setFavour(data.favour)
        }
        writeCachedChat({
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
  }, [])

  async function submitMessage(text) {
    if (!text || sending) return
    setSending(true)

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterId: CHAPTER_ID,
          chatId: CHAT_ID,
          message: text,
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
      setSource(data.source || '')
      setFavour(nextFavour)
      setFavourChange(delta === 0 ? null : delta)

      if (delta > 0) {
        setPortrait((current) => pickPortrait(pleasedPortraits, current))
      } else if (delta < 0) {
        setPortrait((current) => pickPortrait(displeasedPortraits, current))
      } else {
        setPortrait(neutralPortrait)
      }

      writeCachedChat({
        favour: nextFavour,
        messages: nextMessages,
      })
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
        <p className="topbar-caption">A day in the life of Rome’s first emperor</p>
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
            <p>{Math.min(exchanges, CHAPTER_LENGTH)} of {CHAPTER_LENGTH} exchanges</p>
          </section>

          {chaptersOpen && (
            <>
              <nav className="chapter-navigation" aria-label="Chapters">
                <p className="eyebrow">THE STORY</p>
                <ol className="chapter-list">
                  <li>
                    <a className="chapter-link is-current" href="#conversation" aria-current="page">
                      <span className="chapter-number">I</span>
                      <span><strong>First Light</strong><small>The city awakens</small></span>
                      <span className="chapter-status" aria-label="Current chapter">●</span>
                    </a>
                  </li>
                  <li>
                    <a className="chapter-link" href="#conversation">
                      <span className="chapter-number">II</span>
                      <span><strong>The Senate</strong><small>Earn 50% favour</small></span>
                      <span className="lock-icon" aria-label="Locked">⌑</span>
                    </a>
                  </li>
                  <li>
                    <a className="chapter-link" href="#conversation">
                      <span className="chapter-number">III</span>
                      <span><strong>Bread and circuses</strong><small>Reach the Forum</small></span>
                      <span className="lock-icon" aria-label="Locked">⌑</span>
                    </a>
                  </li>
                  <li>
                    <a className="chapter-link" href="#conversation">
                      <span className="chapter-number">IV</span>
                      <span><strong>Legacy</strong><small>Continue your story</small></span>
                      <span className="lock-icon" aria-label="Locked">⌑</span>
                    </a>
                  </li>
                </ol>
              </nav>
              <p className="panel-footnote">Your choices shape the fate of Rome.</p>
            </>
          )}
        </aside>

        <main id="conversation" className="conversation">
          <div className="story-heading">
            <div>
              <p className="eyebrow">CHAPTER I <span>·</span> FIRST LIGHT</p>
              <h1>The city awakens</h1>
            </div>
            <span className="day-marker">ROMA · 27 BCE</span>
          </div>

          <div className="scene-row">
            <section className="scene-card" aria-label="The Roman Forum at dawn">
              <img className="scene-background" src={forumTemple} alt="" />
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
              {source && <p className="speech-source">Source: {source}</p>}
            </div>
          </section>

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
                disabled={sending}
              />
              <button type="submit" disabled={!reply.trim() || sending}>
                Send <span aria-hidden="true">↗</span>
              </button>
            </form>
            <div className="suggested-replies">
              {suggestedReplies.map(({ text }, index) => (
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
              <div className="chat-history" aria-live="polite">
                {messages.map((message, index) => (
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
    </div>
  )
}

export default App