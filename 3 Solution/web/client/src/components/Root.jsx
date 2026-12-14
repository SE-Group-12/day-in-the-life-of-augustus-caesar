import { useEffect, useState } from 'react'
import App from '../App.jsx'
import AdminPage from './AdminPage.jsx'

/**
 * Show the game, or the staff page when the address ends in #admin (R-SEC-10).
 *
 * @returns {import('react').JSX.Element}
 */
function Root() {
  const [isAdmin, setIsAdmin] = useState(() => window.location.hash === '#admin')

  useEffect(() => {
    const onHashChange = () => setIsAdmin(window.location.hash === '#admin')
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return isAdmin ? <AdminPage /> : <App />
}

export default Root
