// The right-hand panel: saved chats in this chapter, and the conversation so far (oldest first).

/**
 * Render the chat log panel.
 *
 * @param {object} props
 * @param {boolean} props.open Whether the panel is expanded.
 * @param {boolean} props.chatsListOpen Whether the saved-chats list is expanded.
 * @param {object[]} props.savedChats Saved chats in this chapter, newest first.
 * @param {string} props.chatId The chat on screen.
 * @param {boolean} props.sending Whether a question is waiting for an answer.
 * @param {boolean} props.newChatDisabled Whether New chat is unavailable (after an ending).
 * @param {object[]} props.chatExchanges Questions and answers to show, oldest first (R-CF-08).
 * @param {import('react').RefObject} props.historyRef Ref for the scrolling conversation list.
 * @param {() => void} props.onClearData Deletes everything this visitor left, for shared computers.
 * @returns {import('react').JSX.Element}
 */
function ChatLogPanel({
  open,
  onToggle,
  chatsListOpen,
  onToggleChatsList,
  savedChats,
  chatId,
  sending,
  newChatDisabled,
  onDeleteAll,
  onNewChat,
  onOpenChat,
  onDeleteChat,
  chatExchanges,
  historyRef,
  onOpenPrivacy,
  onOpenAdmin,
  onClearData,
}) {
  return (
    <aside
      id="chat-log"
      data-tour="chat-log"
      className={`side-panel chat-panel ${open ? 'is-open' : ''}`}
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
          aria-label={open ? 'Hide chat log' : 'Show chat log'}
          aria-expanded={open}
          onClick={onToggle}
        >
          {open ? '›' : '‹'}
        </button>
      </div>
      {open && (
        <>
          <div className="chat-sessions">
            <div className="chat-sessions-header">
              <button
                type="button"
                className="panel-toggle"
                aria-expanded={chatsListOpen}
                onClick={onToggleChatsList}
              >
                {chatsListOpen ? '▾ Saved chats' : '▸ Saved chats'}
              </button>
              <div className="chat-sessions-actions">
                {savedChats.length > 0 && (
                  <button
                    type="button"
                    className="panel-toggle danger-toggle"
                    onClick={onDeleteAll}
                    disabled={sending}
                  >
                    Delete all
                  </button>
                )}
                <button
                  type="button"
                  className="panel-toggle"
                  onClick={onNewChat}
                  disabled={newChatDisabled}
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
                        onClick={() => onOpenChat(item.chatId)}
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
                        onClick={(event) => onDeleteChat(item.chatId, event)}
                      >
                        ×
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* Focusable so keyboard users can scroll back through the conversation (R-ACC-05) */}
          <ol className="chat-history" ref={historyRef} tabIndex={0} aria-label="Conversation so far">

            {chatExchanges.map((exchange, index) => {
              const isLatest = index === chatExchanges.length - 1
              return (
                <li
                  key={exchange.key}
                  className={`chat-exchange${isLatest ? ' is-latest' : ''}`}
                >
                  <p className="chat-exchange-label">
                    {exchange.answer?.ending
                      ? 'The end'
                      : exchange.number
                        ? `Question ${exchange.number}`
                        : 'Opening'}
                    {isLatest && exchange.number > 0 && (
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
                        {/* Where the answer comes from (R-SR-03). Small talk and refusals have none.
                            A quote repeats words the source says he said; anything else is his
                            words written for the game, based on the source (R-SR-06/08, R-HA-07). */}
                        {exchange.answer.source && (
                          <span className="chat-source">
                            {exchange.answer.quote
                              ? 'Quoted (in translation) from: '
                              : 'Based on (wording imagined): '}
                            <cite>{exchange.answer.source}</cite>
                          </span>
                        )}
                        {/* Where historians disagree, a note says so (R-HA-04) */}
                        {exchange.answer.note && (
                          <span className="chat-note">
                            <strong>Historians’ note:</strong> {exchange.answer.note}
                          </span>
                        )}
                      </p>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
          <div className="panel-footnote">
            <p>Every word is remembered.</p>
            <div className="panel-footnote-actions">
              <button
                type="button"
                className="panel-toggle"
                onClick={onOpenPrivacy}
              >
                Privacy notice
              </button>
              <button
                type="button"
                className="panel-toggle"
                onClick={onOpenAdmin}
              >
                Staff access
              </button>
              {/* For shared computers: wipes everything this visitor left, on the device and the
                  server, so the next person starts fresh (R-SEC-13, R-SEC-14). Restart in the top
                  bar is for playing again and keeps ending rewards. */}
              <button
                type="button"
                className="panel-toggle danger-toggle"
                onClick={onClearData}
                disabled={sending}
              >
                Clear my data
              </button>
            </div>
          </div>
        </>
      )}
    </aside>
  )
}

export default ChatLogPanel
