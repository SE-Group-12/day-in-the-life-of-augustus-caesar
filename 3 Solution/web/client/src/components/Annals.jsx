import { useEffect, useRef } from 'react'
import RomanCoin from './RomanCoin'
import annalsEntries from '../data/annalsEntries'

// The Annals: what the player has learned about Augustus, organised with headings,
// paragraphs and bullet points (R-UI-06). Entries start locked and fill in as the player asks
// Augustus about each subject (see annalsEntries.js), so it doubles as a record of the conversation.
// It uses the browser's own <dialog>, which keeps keyboard focus inside it, closes on Esc and
// stops the game underneath being clicked while it's open.
//
// askedTopics: every question topic the player has asked, in any chapter or chat
// newEntryIds: entries unlocked since the player last opened this, marked "New"

/**
 * Render the Annals of Augustus as a modal record of discovered historical topics.
 *
 * @param {object} props Component properties.
 * @param {Set<string>} props.askedTopics Dialogue topic identifiers asked by the player.
 * @param {string[]} props.newEntryIds Entries unlocked since the Annals was last viewed.
 * @param {() => void} props.onClose Callback invoked when the dialog closes.
 * @returns {import('react').JSX.Element} The Annals dialog.
 */
function Annals({ askedTopics, newEntryIds, onClose }) {
  const dialogRef = useRef(null)
  const headingRef = useRef(null)
  /**
   * Determine whether an Annals entry has been revealed.
   *
   * @param {object} entry Annals entry.
   * @returns {boolean} True when at least one unlocking topic was asked.
   */
  const isUnlocked = (entry) => entry.unlockedBy.some((topicId) => askedTopics.has(topicId))
  const unlockedCount = annalsEntries.filter(isUnlocked).length

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    // The browser focuses the first button, which would scroll to the bottom; start at the top
    headingRef.current?.focus({ preventScroll: true })
    dialog.scrollTop = 0
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="annals-dialog"
      aria-labelledby="annals-title"
      onClose={onClose}
      // Clicking the dimmed area outside the panel closes it too
      onClick={(event) => {
        if (event.target === dialogRef.current) dialogRef.current.close()
      }}
    >
      <div className="annals-content">
        <header className="annals-header">
          <RomanCoin
            metal="silver"
            size={96}
            label="A silver coin showing Augustus' laurelled head, inscribed CAESAR AVGVSTVS DIVI F PATER PATRIAE"
          />
          <div>
            <p className="eyebrow">THE ANNALS OF</p>
            <h2 id="annals-title" className="inscription" ref={headingRef} tabIndex={-1}>
              Augustus
            </h2>
            <p className="annals-dates">63 BC – AD 14 · Rome’s first emperor</p>
          </div>
        </header>

        {/* Always shown: who he was, before anything is discovered (R-CF-13) */}
        <section className="annals-overview" aria-labelledby="annals-overview-title">
          <h3 id="annals-overview-title">Augustus at a glance</h3>
          <ul>
            <li>
              <strong>Early life:</strong> born Gaius Octavius in 63 BC, great-nephew of Julius
              Caesar, who adopted him in his will in 44 BC.
            </li>
            <li>
              <strong>Rise to power:</strong> avenged Caesar at Philippi, shared power in the Second
              Triumvirate, then defeated Antony and Cleopatra at Actium in 31 BC.
            </li>
            <li>
              <strong>Rule:</strong> from 27 BC he ruled as princeps, “first citizen”, keeping the
              Senate while holding real power. Historians count him as Rome’s first emperor.
            </li>
            <li>
              <strong>Achievements:</strong> ended a century of civil war, began the long Roman
              peace, rebuilt Rome in marble, reorganised the army and added new provinces.
            </li>
          </ul>
        </section>

        <section className="annals-progress" aria-label="Discovered so far">
          <p>
            <strong>
              {unlockedCount} of {annalsEntries.length}
            </strong>{' '}
            discovered. Ask Augustus about his life to fill in these pages.
          </p>
          <div className="annals-progress-bar" aria-hidden="true">
            <span style={{ width: `${(unlockedCount / annalsEntries.length) * 100}%` }} />
          </div>
        </section>

        {annalsEntries.map((entry) => {
          const unlocked = isUnlocked(entry)
          const isNew = unlocked && newEntryIds.includes(entry.id)
          return (
            <section key={entry.id} className={`annals-entry${unlocked ? '' : ' is-locked'}`}>
              <h3>
                {entry.title}
                <span className="annals-entry-date">{entry.date}</span>
                {isNew && <span className="annals-new">New</span>}
              </h3>
              {unlocked ? (
                <>
                  {entry.paragraphs.map((text) => (
                    <p key={text}>{text}</p>
                  ))}
                  {entry.points && (
                    <ul>
                      {entry.points.map((text) => (
                        <li key={text}>{text}</li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="annals-locked">
                  <span aria-hidden="true">⌑ </span>
                  <span className="sr-only">Not yet discovered. </span>
                  {entry.hint}
                </p>
              )}
            </section>
          )
        })}

        <section className="annals-sources">
          <h3>Find out more</h3>
          {/* Primary and secondary sources (R-SR-01, R-SR-02) */}
          <h4>Ancient sources</h4>
          <ul>
            <li>Augustus, <em>Res Gestae Divi Augusti</em> (his own account of his deeds)</li>
            <li>Suetonius, <em>The Life of Augustus</em></li>
            <li>Cassius Dio, <em>Roman History</em>, books 45–56</li>
            <li>Plutarch, <em>The Life of Antony</em></li>
            <li>Tacitus, <em>Annals</em>, book 1 (written a century later, and often hostile to him)</li>
            <li>Velleius Paterculus, <em>Roman History</em>, book 2 (written by an officer who admired him)</li>
          </ul>
          <p className="annals-note">
            English translations of most of these are free to read on the LacusCurtius website.
          </p>
          <h4>Modern historians</h4>
          <ul>
            <li>
              Adrian Goldsworthy, <em>Augustus: From Revolutionary to Emperor</em> (Weidenfeld &amp;
              Nicolson, 2014): a readable full biography
            </li>
            <li>
              Karl Galinsky, <em>Augustus: Introduction to the Life of an Emperor</em> (Cambridge
              University Press, 2012)
            </li>
            <li>
              Alison E. Cooley, <em>Res Gestae Divi Augusti: Text, Translation, and Commentary</em>{' '}
              (Cambridge University Press, 2009)
            </li>
            <li>
              Paul Zanker, <em>The Power of Images in the Age of Augustus</em> (University of Michigan
              Press, 1988): how his statues, coins and buildings shaped his image
            </li>
            <li>
              Ronald Syme, <em>The Roman Revolution</em> (Oxford University Press, 1939): the classic
              argument that the “restored Republic” hid one man’s rule
            </li>
          </ul>
          <p className="annals-note">
            Augustus’ words in the game are written for this story. Each answer in the chat log
            names the source it is based on. Only answers marked “Quoted” repeat words a source
            says he really said, and where historians disagree, a note tells you so.
          </p>
        </section>

        {/* Stays at the bottom of the panel while scrolling, so it's always in reach */}
        <div className="annals-actions">
          <button type="button" className="tutorial-next" onClick={() => dialogRef.current?.close()}>
            Back to the conversation
          </button>
        </div>
      </div>
    </dialog>
  )
}

export default Annals
