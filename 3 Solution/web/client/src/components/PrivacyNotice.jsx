import { useEffect, useRef } from 'react'
import RomanCoin from './RomanCoin'

/**
 * Display the application's privacy notice in a modal dialog.
 *
 * @param {object} props Component properties.
 * @param {() => void} props.onClose Callback invoked when the dialog closes.
 * @returns {import('react').JSX.Element} The privacy notice dialog.
 */
function PrivacyNotice({ onClose }) {
  const dialogRef = useRef(null)
  const headingRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (!dialog.open) dialog.showModal()

    headingRef.current?.focus({ preventScroll: true })
    dialog.scrollTop = 0
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="annals-dialog privacy-dialog"
      aria-labelledby="privacy-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          dialogRef.current.close()
        }
      }}
    >
      <div className="annals-content privacy-content">

        {/* Header */}
        <header className="annals-header privacy-header">
          <RomanCoin
            metal="silver"
            size={84}
            label="Silver Roman coin featuring Augustus"
          />

          <div className="privacy-header-text">
            <p className="eyebrow">DAY IN THE LIFE OF</p>

            <h2
              id="privacy-title"
              className="inscription"
              ref={headingRef}
              tabIndex={-1}
            >
              Privacy Notice
            </h2>

            <p className="annals-dates">
              Information and Data Protection
            </p>
          </div>

          <button
            type="button"
            className="annals-toast-close"
            aria-label="Close privacy notice"
            onClick={() => dialogRef.current?.close()}
          >
            ×
          </button>
        </header>

        {/* Privacy information */}
        <div className="privacy-sections">

          <section className="privacy-section">
            <h3>01. Information stored</h3>
            <p>
              This application is an educational conversational
              experience about Augustus Caesar. Messages submitted
              during conversations and story progression information
              may be stored by the application. This includes
              conversation text, favour and chapter progress.
            </p>
          </section>

          <section className="privacy-section">
            <h3>02. How information is stored</h3>
            <p>
              Conversation histories and story progression are
              stored in JSON files on the application server.
              The browser also uses local storage to retain
              conversation caches and interface preferences.
            </p>
          </section>

          <section className="privacy-section privacy-important">
            <h3>03. Shared application data</h3>
            <p>
              This version does not use visitor accounts.
              Conversation histories and story progression
              are shared across visitors. Visitors may be able
              to view or delete conversations created by other
              visitors. Restarting the story resets shared
              progress and deletes saved conversations.
            </p>
          </section>

          <section className="privacy-section">
            <h3>04. Deletion</h3>
            <p>
              Visitors can delete individual conversations
              or restart the story. These operations affect
              the shared application data. Restarting the
              story removes all saved conversations and
              resets story progression.
            </p>
          </section>

          <section className="privacy-section">
            <h3>05. Retention</h3>
            <p>
              The application retains saved conversations
              until they are deleted or automatically removed
              when the conversation limit is exceeded.
              The current server configuration retains up
              to 50 saved conversations per chapter.
            </p>
          </section>

          <section className="privacy-section">
            <h3>06. Personal information</h3>
            <p>
              Do not submit passwords, contact details or
              other personal or sensitive information.
              The application applies limited automatic
              redaction before a message is saved, removing
              email addresses, telephone numbers, payment
              card numbers, postcodes, street addresses,
              dates of birth, and names, home towns or
              schools given in phrases such as "my name
              is…", "I live in…" or "I go to… School".
              This cannot identify all personal
              information.
            </p>
          </section>

          <section className="privacy-section">
            <h3>07. External services</h3>
            <p>
              This version of the application does not
              currently use an external AI provider to
              provide conversational messages.
            </p>
          </section>

          <section className="privacy-section">
            <h3>08. Contact</h3>
            <p>
              For questions about this application or its
              data handling, contact the project team
              through the contact details provided by
              the project owner.
            </p>
          </section>

        </div>

        {/* Footer */}
        <div className="annals-actions privacy-actions">
          <button
            type="button"
            className="tutorial-next"
            onClick={() => dialogRef.current?.close()}
          >
            Back to the conversation
          </button>
        </div>

      </div>
    </dialog>
  )
}

export default PrivacyNotice
