import { useEffect, useState } from 'react'
import './App.css'

const suggestedReplies = [
  { text: 'What is your greatest ambition?', change: 5 },
  { text: 'How do you keep the Senate in line?', change: -5 },
]

const initialMessages = [
  { speaker: 'Augustus', text: 'Rome is changing. Tell me, what would you know of my city?' },
]

function App() {
  const [chaptersOpen, setChaptersOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [chatLogOpen, setChatLogOpen] = useState(
    () => !window.matchMedia('(max-width: 700px)').matches,
  )
  const [favour, setFavour] = useState(39)
  const [messages, setMessages] = useState(initialMessages)
  const [reply, setReply] = useState('')
  const [speech, setSpeech] = useState(initialMessages[0].text)
  const [favourChange, setFavourChange] = useState(null)

  useEffect(() => {
    const mobileBreakpoint = window.matchMedia('(max-width: 700px)')
    const updatePanels = (event) => {
      setChaptersOpen(!event.matches)
      setChatLogOpen(!event.matches)
    }

    mobileBreakpoint.addEventListener('change', updatePanels)
    return () => mobileBreakpoint.removeEventListener('change', updatePanels)
  }, [])

  function chooseReply(text, change) {
    const response =
      change > 0
        ? 'A worthy ambition. Rome must be made stronger, and its people must know it.'
        : 'The Senate is an old institution. I prefer to guide it rather than break it.'

    setFavour((current) => Math.min(100, Math.max(0, current + change)))
    setFavourChange(change)
    setMessages((current) => [
      ...current,
      { speaker: 'You', text },
      { speaker: 'Augustus', text: response },
    ])
    setSpeech(response)
  }

  function sendCustomReply(event) {
    event.preventDefault()
    const text = reply.trim()
    if (!text) return

    const response = 'An interesting question. In Rome, every answer carries a consequence.'
    setMessages((current) => [
      ...current,
      { speaker: 'You', text },
      { speaker: 'Augustus', text: response },
    ])
    setSpeech(response)
    setReply('')
    setFavourChange(null)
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

          <section className="progress-card" aria-label={`Progress: ${favour}% favour`}>
            <div className="progress-copy">
              <span>Progress</span>
              <strong>{favour}%</strong>
            </div>
            <progress className="progress-track" value={favour} max="100" aria-label="Favour">
              {favour}%
            </progress>
            <p>Favour with the people</p>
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

          <section className="scene-card" aria-label="The Roman Forum at dawn">
            <div className="scene-sky" aria-hidden="true">
              <span className="scene-sun" />
              <span className="scene-hill scene-hill-back" />
              <span className="scene-hill scene-hill-front" />
              <svg className="temple-art" viewBox="0 0 500 190" role="img" aria-label="Illustration of a Roman temple">
                <path d="M75 73 250 10l175 63H75Z" />
                <path d="M95 77h310v13H95zM105 162h290v15H105zM85 178h330v12H85z" />
                <path d="M119 94h22v65h-22zM178 94h22v65h-22zM239 94h22v65h-22zM300 94h22v65h-22zM359 94h22v65h-22z" />
              </svg>
              <span className="scene-label">THE ROMAN FORUM</span>
            </div>
          </section>

          <section className="speech-card" aria-live="polite">
            <div className="speaker-seal" aria-hidden="true">A</div>
            <div>
              <p className="eyebrow">AUGUSTUS</p>
              <p className="speech-text">{speech}</p>
              {favourChange !== null && (
                <p className={`favour-feedback ${favourChange > 0 ? 'is-positive' : 'is-negative'}`}>
                  Favour {favourChange > 0 ? '+' : ''}{favourChange}%
                </p>
              )}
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
              />
              <button type="submit" disabled={!reply.trim()}>Send <span aria-hidden="true">↗</span></button>
            </form>
            <div className="suggested-replies">
              {suggestedReplies.map(({ text, change }, index) => (
                <button key={text} type="button" onClick={() => chooseReply(text, change)}>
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
