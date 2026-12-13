import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Root from './components/Root.jsx';

/**
 * Mount the React application and enable development checks for the component tree.
 * Root shows the game, or the staff page at #admin.
 *
 * @returns {void}
 */
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
