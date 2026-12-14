import RomanCoin from './RomanCoin'

// The small "New in the Annals" notification after a question reveals a new entry.
// The outer region is always on the page so screen readers announce the notification when it appears.

/**
 * Render the Annals notification area.
 *
 * @param {object} props
 * @param {{titles: string[]}|null} props.toast The entries just revealed, or null when hidden.
 * @returns {import('react').JSX.Element}
 */
function AnnalsToast({ toast, onRead, onDismiss }) {
  return (
    <div className="annals-toast-region" role="status" aria-live="polite">
      {toast && (
        <div className="annals-toast">
          <RomanCoin metal="gold" size={34} />
          <div className="annals-toast-text">
            <p className="annals-toast-eyebrow">New in the Annals</p>
            <p className="annals-toast-title">{toast.titles.join(', ')}</p>
          </div>
          <button type="button" className="tutorial-next" onClick={onRead}>
            Read
          </button>
          <button
            type="button"
            className="annals-toast-close"
            aria-label="Dismiss"
            onClick={onDismiss}
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}

export default AnnalsToast
