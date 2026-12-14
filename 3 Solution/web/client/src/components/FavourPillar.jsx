// A marble Ionic column that fills with gold as favour rises.
// The capital and base keep their shape; only the shaft stretches with the panel height.

const FLUTES = [6, 11, 16, 20, 24, 29, 34]
const JOINTS = [25, 50, 75]

/**
 * Render a Roman column whose gold fill represents the player's current favour.
 *
 * @param {object} props Component properties.
 * @param {number} props.favour Current favour percentage.
 * @param {number} props.enemyThreshold Favour percentage that represents the enemy boundary.
 * @returns {import('react').JSX.Element} The favour pillar SVG composition.
 */
function FavourPillar({ favour, enemyThreshold }) {
  const level = Math.min(100, Math.max(0, favour)) / 100

  return (
    <div className="pillar" aria-hidden="true">
      <svg className="pillar-capital" viewBox="0 0 60 26">
        <defs>
          <linearGradient id="favour-marble-h" x1="0" x2="1">
            <stop offset="0" stopColor="#cfc4ad" />
            <stop offset="0.35" stopColor="#fbf7ee" />
            <stop offset="0.65" stopColor="#efe6d2" />
            <stop offset="1" stopColor="#b9ad93" />
          </linearGradient>
        </defs>
        {/* abacus */}
        <rect x="4" y="0" width="52" height="5" rx="1" fill="url(#favour-marble-h)" stroke="#8c7d5e" strokeWidth="0.8" />
        {/* volutes */}
        <path
          d="M6 6h48v6H6z"
          fill="url(#favour-marble-h)"
          stroke="#8c7d5e"
          strokeWidth="0.8"
        />
        <circle cx="8" cy="12" r="6" fill="url(#favour-marble-h)" stroke="#8c7d5e" strokeWidth="0.8" />
        <circle cx="52" cy="12" r="6" fill="url(#favour-marble-h)" stroke="#8c7d5e" strokeWidth="0.8" />
        <path d="M8 12m-3 0a3 3 0 1 0 6 0a2 2 0 1 0 -4 0" fill="none" stroke="#8c7d5e" strokeWidth="0.8" />
        <path d="M52 12m3 0a3 3 0 1 1 -6 0a2 2 0 1 1 4 0" fill="none" stroke="#8c7d5e" strokeWidth="0.8" />
        {/* echinus with egg-and-dart */}
        <path d="M13 12h34q-2 7 -6 8H19q-4 -1 -6 -8z" fill="url(#favour-marble-h)" stroke="#8c7d5e" strokeWidth="0.8" />
        {[20, 26, 32, 38].map((x) => (
          <ellipse key={x} cx={x + 1} cy="15" rx="2" ry="2.6" fill="none" stroke="#a8996f" strokeWidth="0.6" />
        ))}
        {/* necking ring */}
        <rect x="9" y="21" width="42" height="4" rx="1" fill="#d4a64a" stroke="#8a6420" strokeWidth="0.6" />
      </svg>

      <svg className="pillar-shaft" viewBox="0 0 40 100" preserveAspectRatio="none">
        <defs>
          <clipPath id="favour-shaft-clip">
            {/* slight entasis: the shaft narrows toward the top */}
            <path d="M2 100 L4 0 H36 L38 100 Z" />
          </clipPath>
          <linearGradient id="favour-shaft-marble" x1="0" x2="1">
            <stop offset="0" stopColor="#c4b89c" />
            <stop offset="0.3" stopColor="#fbf8f0" />
            <stop offset="0.55" stopColor="#f1e9d8" />
            <stop offset="1" stopColor="#ada085" />
          </linearGradient>
          <linearGradient id="favour-shaft-gold" x1="0" x2="1">
            <stop offset="0" stopColor="#9a6d1e" />
            <stop offset="0.3" stopColor="#f3d27a" />
            <stop offset="0.55" stopColor="#d9a94a" />
            <stop offset="1" stopColor="#7d5616" />
          </linearGradient>
          <linearGradient id="favour-shaft-shine" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        <g clipPath="url(#favour-shaft-clip)">
          <rect width="40" height="100" fill="url(#favour-shaft-marble)" />
          <g className="pillar-fill" style={{ transform: `scaleY(${level})` }}>
            <rect width="40" height="100" fill="url(#favour-shaft-gold)" />
            <rect width="40" height="6" fill="url(#favour-shaft-shine)" />
          </g>
          {FLUTES.map((x) => (
            <g key={x}>
              <line x1={x} y1="0" x2={x} y2="100" stroke="#000" strokeOpacity="0.18" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
              <line x1={x + 1} y1="0" x2={x + 1} y2="100" stroke="#fff" strokeOpacity="0.45" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
          {JOINTS.map((y) => (
            <line key={y} x1="0" y1={100 - y} x2="40" y2={100 - y} stroke="#3b3426" strokeOpacity="0.7" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          ))}
          <line
            x1="0"
            y1={100 - enemyThreshold}
            x2="40"
            y2={100 - enemyThreshold}
            stroke="#a3261b"
            strokeWidth="1.5"
            strokeDasharray="3 2"
            vectorEffect="non-scaling-stroke"
          />
        </g>
        <path d="M2 100 L4 0 H36 L38 100 Z" fill="none" stroke="#8c7d5e" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>

      <svg className="pillar-base" viewBox="0 0 60 18">
        {/* torus mouldings and plinth */}
        <rect x="8" y="0" width="44" height="4" rx="2" fill="url(#favour-marble-h)" stroke="#8c7d5e" strokeWidth="0.8" />
        <rect x="6" y="4" width="48" height="3" fill="#d4a64a" stroke="#8a6420" strokeWidth="0.6" />
        <rect x="5" y="7" width="50" height="5" rx="2.5" fill="url(#favour-marble-h)" stroke="#8c7d5e" strokeWidth="0.8" />
        <rect x="2" y="12" width="56" height="6" rx="1" fill="url(#favour-marble-h)" stroke="#8c7d5e" strokeWidth="0.8" />
      </svg>
    </div>
  )
}

export default FavourPillar
