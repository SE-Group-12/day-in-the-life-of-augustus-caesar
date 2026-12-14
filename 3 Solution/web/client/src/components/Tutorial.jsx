import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

// A short guided tour of the main screen (R-UI-02, R-UI-05). Each step points at one part of the
// page and explains it in a sentence or two. It only reads the page to find where things are:
// it never changes the game, and while it's open the game underneath can't be clicked.
//
// Steps point at elements with a matching data-tour="..." attribute in App.jsx. If that part of
// the page is hidden (a collapsed panel, or a small screen), the step is shown in the middle instead.

const steps = [
  {
    target: null,
    title: 'Welcome to Rome, AD 12',
    body: 'You have one day to talk with Augustus, Rome’s first emperor. This quick tour shows you how to play.',
  },
  {
    target: 'reply',
    title: 'Ask Augustus a question',
    body: 'Click one of the suggested questions (or press 1 or 2 on your keyboard), or type your own and press Send. Questions you have already asked are marked “✓ Asked”.',
  },
  {
    target: 'favour',
    title: 'Win his favour',
    body: 'Each answer can raise or lower Augustus’ favour, shown on this pillar with your rank underneath. Fall to 0% for too long and you will be exiled.',
  },
  {
    target: 'chapters',
    title: 'Move through the day',
    body: 'Ten questions finish a chapter. Chapter III only opens with 50% favour. You can go back to earlier chapters at any time.',
  },
  {
    target: 'chat-log',
    title: 'Look back at the conversation',
    body: 'Everything you and Augustus say is kept here. Start a new chat whenever you like: your favour and progress carry over.',
  },
  {
    target: 'help',
    title: 'How will your day end?',
    body: 'The story ends in Chapter IV, and your favour decides how Augustus says goodbye. Say goodbye to him sooner and you leave as a citizen of Rome. Reopen this guide here, and read the Annals, which fill in as you learn about him.',
  },
]

const GAP = 14 // space between the highlighted area and the card (px)
const EDGE = 12 // closest the card may come to the edge of the window (px)
const PADDING = 6 // extra space around the highlighted area (px)

// The highlighted element's box, or null if it isn't on screen
/**
 * Locate a tutorial target in the document and confirm that it is visible.
 *
 * @param {string|null} name Data-tour target name.
 * @returns {{element: Element, rect: DOMRect}|null} The visible target and its bounding rectangle.
 */
function findTarget(name) {
  if (!name) return null
  const element = document.querySelector(`[data-tour="${name}"]`)
  if (!element) return null
  const rect = element.getBoundingClientRect()
  const visible = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight
  return visible ? { element, rect } : null
}

// Puts the card next to the highlighted area, on whichever side has room
/**
 * Position a tutorial card beside a target while keeping it within the viewport.
 *
 * @param {DOMRect} rect Target bounding rectangle.
 * @param {{width: number, height: number}} card Tutorial card dimensions.
 * @returns {{top: number, left: number}} Card position in viewport coordinates.
 */
function placeCard(rect, card) {
  const width = window.innerWidth
  const height = window.innerHeight
  const clampX = (x) => Math.min(Math.max(x, EDGE), width - card.width - EDGE)
  const clampY = (y) => Math.min(Math.max(y, EDGE), height - card.height - EDGE)
  const centreX = rect.left + rect.width / 2 - card.width / 2
  const centreY = rect.top + rect.height / 2 - card.height / 2

  const options = [
    { fits: height - rect.bottom >= card.height + GAP + EDGE, top: rect.bottom + GAP, left: clampX(centreX) },
    { fits: rect.top >= card.height + GAP + EDGE, top: rect.top - GAP - card.height, left: clampX(centreX) },
    { fits: width - rect.right >= card.width + GAP + EDGE, top: clampY(centreY), left: rect.right + GAP },
    { fits: rect.left >= card.width + GAP + EDGE, top: clampY(centreY), left: rect.left - GAP - card.width },
  ]
  const choice = options.find((option) => option.fits)
  // Nowhere fits (a very large area on a small screen): sit at the bottom of the window
  return choice ? { top: choice.top, left: choice.left } : { top: height - card.height - EDGE, left: clampX(centreX) }
}

/**
 * Render the guided how-to-play tutorial and trap keyboard focus within it.
 *
 * @param {object} props Component properties.
 * @param {() => void} props.onClose Callback invoked to finish or skip the tutorial.
 * @returns {import('react').JSX.Element} The tutorial overlay.
 */
function Tutorial({ onClose }) {
  const [index, setIndex] = useState(0)
  // step: which step this layout was worked out for (the card stays hidden until it's placed)
  const [layout, setLayout] = useState({ step: -1, spotlight: null, card: null })
  const cardRef = useRef(null)
  const step = steps[index]
  const isLast = index === steps.length - 1

  // Where the spotlight and card go for this step; worked out again if the window changes
  const measure = useCallback(() => {
    const card = cardRef.current
    if (!card) return
    const target = findTarget(step.target)
    if (!target) {
      setLayout({ step: index, spotlight: null, card: null })
      return
    }
    const { rect } = target
    const spotlight = {
      top: rect.top - PADDING,
      left: rect.left - PADDING,
      width: rect.width + PADDING * 2,
      height: rect.height + PADDING * 2,
    }
    setLayout({ step: index, spotlight, card: placeCard(spotlight, card.getBoundingClientRect()) })
  }, [index, step.target])

  // Bring the highlighted part into view, then place everything once the page has settled
  useLayoutEffect(() => {
    findTarget(step.target)?.element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const frame = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(frame)
  }, [measure, step.target])

  useEffect(() => {
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [measure])

  // Move focus into the tour, and give it back to whatever had it when the tour closes
  useEffect(() => {
    const previous = document.activeElement
    return () => {
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])

  // Each new step is announced to screen readers and keyboard focus moves to it, once it's shown
  const ready = layout.step === index
  useEffect(() => {
    if (ready) cardRef.current?.focus()
  }, [ready, index])

  /**
   * Advance or finish the tutorial.
   *
   * @returns {void}
   */
  const next = () => (isLast ? onClose() : setIndex((current) => current + 1))

  /**
   * Return to the previous tutorial step.
   *
   * @returns {void}
   */
  const back = () => setIndex((current) => Math.max(0, current - 1))

  /**
   * Support Escape and a keyboard-focus trap while the tutorial is open.
   *
   * @param {KeyboardEvent} event Keyboard event.
   * @returns {void}
   */
  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    // Keep keyboard focus inside the tour while it's open
    if (event.key === 'Tab') {
      const focusable = cardRef.current?.querySelectorAll('button:not([disabled])')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === cardRef.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  const centred = !layout.card

  return (
    <div className="tutorial-layer" onKeyDown={handleKeyDown}>
      {/* Covers the game so nothing underneath can be clicked during the tour */}
      <div className={`tutorial-blocker${layout.spotlight ? '' : ' is-dimmed'}`} aria-hidden="true" />
      {layout.spotlight && <div className="tutorial-spotlight" style={layout.spotlight} aria-hidden="true" />}

      <div
        ref={cardRef}
        className={`tutorial-card${centred ? ' is-centred' : ''}`}
        style={{ ...(centred ? {} : layout.card), visibility: ready ? 'visible' : 'hidden' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-title"
        aria-describedby="tutorial-body"
        tabIndex={-1}
      >
        <p className="tutorial-count">
          How to play · {index + 1} of {steps.length}
        </p>
        <h2 id="tutorial-title">{step.title}</h2>
        <p id="tutorial-body">{step.body}</p>

        <div className="tutorial-dots" aria-hidden="true">
          {steps.map((item, dot) => (
            <span key={item.title} className={dot === index ? 'is-current' : undefined} />
          ))}
        </div>

        <div className="tutorial-actions">
          {!isLast && (
            <button type="button" className="tutorial-skip" onClick={onClose}>
              Skip tour
            </button>
          )}
          <div className="tutorial-nav">
            {index > 0 && (
              <button type="button" className="panel-toggle" onClick={back}>
                Back
              </button>
            )}
            <button type="button" className="tutorial-next" onClick={next}>
              {isLast ? 'Start playing' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Tutorial
