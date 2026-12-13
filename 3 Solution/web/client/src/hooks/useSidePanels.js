import { useEffect, useState } from 'react'

// Whether the Chapters and Chat log panels are open. They start open on larger screens and
// closed on phones, and follow the screen size if it changes (e.g. rotating a tablet).

const MOBILE_QUERY = '(max-width: 900px)' // keep in step with the layout @media rules in App.css

/**
 * Track the open state of the two side panels.
 *
 * @returns {{chaptersOpen: boolean, setChaptersOpen: Function, chatLogOpen: boolean, setChatLogOpen: Function}}
 */
export default function useSidePanels() {
  const [chaptersOpen, setChaptersOpen] = useState(() => !window.matchMedia(MOBILE_QUERY).matches)
  const [chatLogOpen, setChatLogOpen] = useState(() => !window.matchMedia(MOBILE_QUERY).matches)

  useEffect(() => {
    const mobileBreakpoint = window.matchMedia(MOBILE_QUERY)
    /**
     * Synchronize side-panel visibility with the mobile breakpoint.
     *
     * @param {MediaQueryListEvent} event MatchMedia change event.
     * @returns {void}
     */
    const updatePanels = (event) => {
      setChaptersOpen(!event.matches)
      setChatLogOpen(!event.matches)
    }

    mobileBreakpoint.addEventListener('change', updatePanels)
    return () => mobileBreakpoint.removeEventListener('change', updatePanels)
  }, [])

  return { chaptersOpen, setChaptersOpen, chatLogOpen, setChatLogOpen }
}
