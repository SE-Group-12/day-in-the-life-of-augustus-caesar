import { ENEMY_THRESHOLD } from '../data/favour'
import FavourPillar from './FavourPillar'

// Beside the scene: favour as a number and a pillar, the latest change, and the player's rank.

/**
 * Render the favour panel.
 *
 * @param {object} props
 * @param {number} props.favour Augustus' favour (0-100).
 * @param {number|null} props.favourChange The change from the last answer, or null.
 * @param {{name: string, min: number}} props.currentRank The player's rank.
 * @param {{name: string, min: number}|undefined} props.nextRank The next rank up, if any.
 * @returns {import('react').JSX.Element}
 */
function FavourPanel({ favour, favourChange, currentRank, nextRank }) {
  return (
    <aside className="favour-pillar" data-tour="favour" aria-label={`Favour: ${favour}%, rank ${currentRank.name}`}>
      <strong className="favour-value">{favour}%</strong>
      <span
        className={`favour-badge ${
          favourChange === null ? 'is-empty' : favourChange > 0 ? 'is-positive' : 'is-negative'
        }`}
        aria-hidden={favourChange === null}
      >
        {favourChange === null ? '0' : `${favourChange > 0 ? '+' : ''}${favourChange}`}
      </span>
      <FavourPillar favour={favour} enemyThreshold={ENEMY_THRESHOLD} />
      <p className="eyebrow favour-label">FAVOUR</p>
      <p className={`favour-rank${currentRank.name === 'Enemy' ? ' is-enemy' : ''}`}>{currentRank.name}</p>
      {nextRank && <p className="favour-next">Next: {nextRank.name} at {nextRank.min}%</p>}
    </aside>
  )
}

export default FavourPanel
