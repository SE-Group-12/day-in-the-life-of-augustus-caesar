import { useEffect, useRef, useState } from 'react'

// Reveals text one letter at a time, in the style of RPG dialogue boxes, with short pauses
// after punctuation so sentences read naturally. Clicking skips to the full line.
// Give it key={text} where it's used, so a new line restarts the typing from the beginning.
// onDone (optional) is called once the whole line is showing, whether typed out or skipped.
// onLetter (optional) is called each time a letter (not a space) is typed, e.g. for a voice sound.

const LETTER_DELAY = 28 // ms per letter, roughly 35 letters a second
const PAUSES = {
  '.': 260,
  '!': 260,
  '?': 260,
  '…': 320,
  ',': 120,
  ';': 140,
  ':': 140,
  '—': 140,
}

/**
 * Determine whether the user has enabled reduced-motion preferences.
 *
 * @returns {boolean} True when animation should be reduced.
 */
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Render dialogue text with an optional letter-by-letter typewriter effect.
 *
 * @param {object} props Component properties.
 * @param {string} props.text Full text to display.
 * @param {string} [props.className=''] Optional CSS class names.
 * @param {() => void} [props.onDone] Callback invoked after the text is complete.
 * @param {(letter: string) => void} [props.onLetter] Callback invoked for each typed non-space character.
 * @returns {import('react').JSX.Element} The rendered dialogue paragraph.
 */
function TypewriterText({ text, className, onDone, onLetter }) {
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? text.length : 0))
  const done = shown >= text.length

  // Keep the latest callback without restarting anything when the parent re-renders
  const onDoneRef = useRef(onDone)
  const onLetterRef = useRef(onLetter)
  useEffect(() => {
    onDoneRef.current = onDone
    onLetterRef.current = onLetter
  })
  useEffect(() => {
    if (done) onDoneRef.current?.()
  }, [done])

  useEffect(() => {
    if (done) return undefined
    const previous = text[shown - 1]
    // Only pause after punctuation that ends a word, not inside things like "3.5"
    const pause = PAUSES[previous] && text[shown] === ' ' ? PAUSES[previous] : 0
    const timer = setTimeout(() => {
      if (text[shown] && text[shown].trim()) onLetterRef.current?.(text[shown])
      setShown((count) => count + 1)
    }, LETTER_DELAY + pause)
    return () => clearTimeout(timer)
  }, [shown, done, text])

  return (
    <p
      className={`${className}${done ? '' : ' is-typing'}`}
      onClick={() => setShown(text.length)}
      title={done ? undefined : 'Click to skip'}
    >
      {/* Screen readers get the whole line at once instead of every letter */}
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, shown)}
        {/* The rest is laid out but invisible, so the box doesn't change size or re-wrap while typing */}
        <span className="typewriter-hidden">{text.slice(shown)}</span>
      </span>
    </p>
  )
}

export default TypewriterText
