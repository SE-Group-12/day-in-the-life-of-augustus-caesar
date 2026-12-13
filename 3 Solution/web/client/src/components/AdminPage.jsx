import { useState } from 'react'
import {
  adminCheck,
  adminDeleteChat,
  adminDeleteMessage,
  adminGetChat,
  adminListChats,
} from '../api/client'
import { chapters } from '../data/chapters'
import '../App.css'

// The staff page (R-SEC-10), opened by adding #admin to the game's address. Staff sign in with
// the password set as ADMIN_PASSWORD on the server, then can read every saved conversation and
// delete a whole one, or a single question and its answer, that holds something inappropriate,
// personal or out of date. The password is only kept while the page is open.

const chapterName = (chapterId) => {
  const chapter = chapters.find((item) => item.id === chapterId)
  return chapter ? `Chapter ${chapter.numeral}: ${chapter.title}` : chapterId
}

const formatDate = (iso) => (iso ? new Date(iso).toLocaleString() : 'Unknown')

/**
 * Render the staff page.
 *
 * @returns {import('react').JSX.Element}
 */
function AdminPage() {
  const [password, setPassword] = useState('')
  const [signedIn, setSignedIn] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [chats, setChats] = useState([])
  const [open, setOpen] = useState(null) // { chapterId, chatId, chat }

  // Run a request, turning failures into a message on the page
  async function attempt(action) {
    setBusy(true)
    setError('')
    try {
      return await action()
    } catch {
      setError('The game server could not be reached.')
      return null
    } finally {
      setBusy(false)
    }
  }

  async function loadChats() {
    const result = await attempt(() => adminListChats(password))
    if (!result) return
    if (!result.ok) {
      setError(result.data?.error || 'Could not load the conversations.')
      return
    }
    setChats(result.data.chats || [])
  }

  async function signIn(event) {
    event.preventDefault()
    if (!password) {
      setError('Enter the staff password.')
      return
    }
    const result = await attempt(() => adminCheck(password))
    if (!result) return
    if (!result.ok) {
      setError(result.data?.error || 'Could not sign in.')
      return
    }
    setSignedIn(true)
    setStatus('Signed in.')
    await loadChats()
  }

  function signOut() {
    setPassword('')
    setSignedIn(false)
    setChats([])
    setOpen(null)
    setStatus('Signed out.')
  }

  // A chat is named by its visitor, chapter and chat id (item from the list)
  const sameChat = (a, b) =>
    a && b && a.visitor === b.visitor && a.chapterId === b.chapterId && a.chatId === b.chatId

  async function viewChat(item) {
    const { visitor, chapterId, chatId } = item
    const result = await attempt(() => adminGetChat(password, item))
    if (!result) return
    if (!result.ok) {
      setError(result.data?.error || 'Could not load that conversation.')
      return
    }
    setOpen({ visitor, chapterId, chatId, chat: result.data })
  }

  async function deleteChat(item) {
    if (!window.confirm(`Delete the whole conversation "${item.title}"? This cannot be undone.`)) return
    const result = await attempt(() => adminDeleteChat(password, item))
    if (!result) return
    if (!result.ok) {
      setError(result.data?.error || 'Could not delete that conversation.')
      return
    }
    if (sameChat(open, item)) setOpen(null)
    setStatus(`Deleted "${item.title}".`)
    await loadChats()
  }

  async function deleteMessage(index, text) {
    if (!window.confirm(`Delete the question "${text}" and Augustus' answer to it? This cannot be undone.`)) {
      return
    }
    const result = await attempt(() => adminDeleteMessage(password, open, index))
    if (!result) return
    if (!result.ok) {
      setError(result.data?.error || 'Could not delete that message.')
      return
    }
    setOpen({ ...open, chat: result.data.chat })
    setStatus('Deleted the question and its answer.')
    await loadChats()
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <p className="eyebrow">ROMA / AUGUSTUS</p>
          <h1>Staff: saved conversations</h1>
        </div>
        <div className="admin-header-actions">
          {signedIn && (
            <button type="button" className="panel-toggle" onClick={signOut}>
              Sign out
            </button>
          )}
          <a className="panel-toggle" href={window.location.pathname}>
            Back to the game
          </a>
        </div>
      </header>

      {/* Results of each action are announced to screen readers */}
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>

      {!signedIn && (
        <form className="admin-card admin-sign-in" onSubmit={signIn} noValidate>
          <h2>Sign in</h2>
          <p>
            This page lets authorised staff remove conversations that contain inappropriate,
            personal or out-of-date information.
          </p>
          <label htmlFor="admin-password">Staff password</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? 'admin-error' : undefined}
          />
          {error && (
            <p id="admin-error" className="admin-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="ending-button is-primary" disabled={busy}>
            Sign in
          </button>
        </form>
      )}

      {signedIn && (
        <div className="admin-layout">
          <section className="admin-card" aria-labelledby="admin-chats-title">
            <div className="admin-card-heading">
              <h2 id="admin-chats-title">Conversations ({chats.length})</h2>
              <button type="button" className="panel-toggle" onClick={loadChats} disabled={busy}>
                Refresh
              </button>
            </div>
            {error && (
              <p className="admin-error" role="alert">
                {error}
              </p>
            )}
            {chats.length === 0 ? (
              <p>There are no saved conversations.</p>
            ) : (
              <ul className="admin-chat-list">
                {chats.map((item) => {
                  const isOpen = sameChat(open, item)
                  return (
                    <li
                      key={`${item.visitor}/${item.chapterId}/${item.chatId}`}
                      className={isOpen ? 'is-open' : ''}
                    >
                      <div className="admin-chat-text">
                        <strong>{item.title}</strong>
                        <small>
                          {/* Anonymous: the start of the visitor's folder name, to tell visitors apart */}
                          Visitor {item.visitor.slice(0, 6)} · {chapterName(item.chapterId)} ·{' '}
                          {item.questions} visitor message
                          {item.questions === 1 ? '' : 's'} · {formatDate(item.updatedAt)}
                        </small>
                      </div>
                      <div className="admin-chat-actions">
                        <button
                          type="button"
                          className="panel-toggle"
                          aria-pressed={isOpen}
                          onClick={() => viewChat(item)}
                          disabled={busy}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="panel-toggle danger-toggle"
                          onClick={() => deleteChat(item)}
                          disabled={busy}
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {open && (
            <section className="admin-card" aria-labelledby="admin-open-title">
              <div className="admin-card-heading">
                <h2 id="admin-open-title">{chapterName(open.chapterId)}</h2>
                <button type="button" className="panel-toggle" onClick={() => setOpen(null)}>
                  Close
                </button>
              </div>
              <ol className="admin-messages">
                {(open.chat.messages || []).map((message, index) => (
                  <li key={index} className={message.speaker === 'You' ? 'from-player' : 'from-augustus'}>
                    <p>
                      <strong>{message.speaker === 'You' ? 'Visitor' : 'Augustus'}:</strong> {message.text}
                    </p>
                    {message.speaker === 'You' && (
                      <button
                        type="button"
                        className="panel-toggle danger-toggle"
                        onClick={() => deleteMessage(index, message.text)}
                        disabled={busy}
                      >
                        Delete question and answer
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </main>
  )
}

export default AdminPage
