import EndingRewards from './EndingRewards'

// The bar across the top of the screen: the game's name, the ending rewards and the main buttons.

/**
 * Render the top bar.
 *
 * @param {object} props
 * @param {string[]} props.rewards Endings reached (their rewards are shown).
 * @param {string[]} props.newRewards Endings reached during this visit.
 * @param {boolean} props.chaptersOpen Whether the Chapters panel is open (phones only).
 * @param {boolean} props.chatLogOpen Whether the Chat log panel is open (phones only).
 * @param {number} props.annalsUnlockedCount Annals entries discovered so far.
 * @param {number} props.annalsTotal Total Annals entries.
 * @param {number} props.annalsNewCount Entries discovered since the Annals were last opened.
 * @param {boolean} props.soundOn Whether sound effects are on.
 * @param {boolean} props.newChatDisabled Whether New chat is unavailable (after an ending).
 * @param {boolean} props.restartDisabled Whether Restart is unavailable (while sending).
 * @returns {import('react').JSX.Element}
 */
function TopBar({
  rewards,
  newRewards,
  chaptersOpen,
  chatLogOpen,
  onToggleChapters,
  onToggleChatLog,
  annalsUnlockedCount,
  annalsTotal,
  annalsNewCount,
  onOpenAnnals,
  soundOn,
  onToggleSound,
  onOpenTutorial,
  onNewChat,
  newChatDisabled,
  onRestart,
  restartDisabled,
}) {
  return (
    <header className="topbar">
      {/* Its name is the visible "ROMA AUGUSTUS" plus a hidden hint, so voice control users can
          say what they see (WCAG 2.5.3) */}
      <a className="wordmark" href="#conversation">
        <span className="wordmark-mark" aria-hidden="true">A</span>
        <span>ROMA <span className="wordmark-divider" aria-hidden="true">/</span> AUGUSTUS</span>
        <span className="sr-only">, back to the conversation</span>
      </a>
      <EndingRewards earned={rewards} newlyEarned={newRewards} />
      <div className="mobile-panel-controls" aria-label="Conversation panels">
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={chaptersOpen}
          onClick={onToggleChapters}
        >
          {chaptersOpen ? 'Hide chapters' : 'Chapters'}
        </button>
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={chatLogOpen}
          onClick={onToggleChatLog}
        >
          {chatLogOpen ? 'Hide chat log' : 'Chat log'}
        </button>
      </div>
      <div className="topbar-end">
        <p className="topbar-caption">A day in the life of Rome’s first emperor</p>
        <button
          type="button"
          className={`panel-toggle annals-button${annalsNewCount > 0 ? ' has-new' : ''}`}
          onClick={onOpenAnnals}
        >
          Annals
          <span className="annals-count">
            {annalsUnlockedCount}/{annalsTotal}
          </span>
          {annalsNewCount > 0 && (
            <span className="annals-new-dot">
              <span className="sr-only">, {annalsNewCount} new</span>
            </span>
          )}
        </button>
        <button
          type="button"
          className="panel-toggle sound-toggle"
          aria-pressed={soundOn}
          aria-label="Sound effects"
          title={soundOn ? 'Sound on: click to mute' : 'Sound off: click to turn on'}
          onClick={onToggleSound}
        >
          <span aria-hidden="true">{soundOn ? '🔊' : '🔇'}</span>
        </button>
        <button type="button" className="panel-toggle" data-tour="help" onClick={onOpenTutorial}>
          <span aria-hidden="true">?</span> How to play
        </button>
        {/* Always on screen, even when the chat log panel is closed (R-UI-07) */}
        <button
          type="button"
          className="panel-toggle"
          onClick={onNewChat}
          disabled={newChatDisabled}
        >
          <span aria-hidden="true">+</span> New chat
        </button>
        <button type="button" className="panel-toggle" onClick={onRestart} disabled={restartDisabled}>
          <span aria-hidden="true">↺</span> Restart
        </button>
      </div>
    </header>
  )
}

export default TopBar
