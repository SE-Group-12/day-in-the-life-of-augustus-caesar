// The right-hand panel: saved chats in this chapter, and the conversation so far (newest first).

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
 * @param {object[]} props.chatExchanges Questions and answers to show, newest first.
 * @param {import('react').RefObject} props.historyRef Ref for the scrolling conversation list.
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

          <ol className="chat-history" ref={historyRef}>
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
            {' '}
            <button
              type="button"
              className="panel-toggle"
              onClick={onOpenPrivacy}
            >
              Privacy notice
            </button>
          </div>
        </>
      )}
    </aside>
  )
}

export default ChatLogPanel
