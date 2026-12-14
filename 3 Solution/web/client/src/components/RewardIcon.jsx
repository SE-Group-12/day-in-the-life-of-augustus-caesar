import { useId } from 'react'
import RomanCoin from './RomanCoin'

// The picture for each ending's reward (see data/rewards.js), drawn in SVG so it stays sharp at
// any size: a laurel wreath for a friend, Augustus' gold coin for a citizen, a guard's spear for exile.

// The wreath's leaves, worked out once: two branches curving up from the tie at the bottom
const LEAVES = (() => {
  const leaves = []
  for (let i = 0; i < 7; i += 1) {
    const angle = 78 - i * 21 // from just right of the bottom, round and up the right side
    for (const side of [1, -1]) {
      const a = side === 1 ? angle : 180 - angle
      const rad = (a * Math.PI) / 180
      leaves.push({ x: 16 + 10.5 * Math.cos(rad), y: 17 + 10.5 * Math.sin(rad), rotate: a + side * 25 })
    }
  }
  return leaves
})()

function LaurelWreath({ size }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-leaf`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6dc8a" />
          <stop offset="1" stopColor="#a87b1c" />
        </linearGradient>
      </defs>
      {LEAVES.map((leaf, index) => (
        <ellipse
          key={index}
          cx={leaf.x}
          cy={leaf.y}
          rx="1.7"
          ry="3.6"
          transform={`rotate(${leaf.rotate} ${leaf.x} ${leaf.y})`}
          fill={`url(#${id}-leaf)`}
          stroke="#6b4c0c"
          strokeWidth="0.5"
        />
      ))}
      {/* Red ribbon where the branches meet */}
      <path d="M16 27.5 l-3 4 M16 27.5 l3 4" stroke="#801818" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="16" cy="27.3" r="1.8" fill="#a52a2a" stroke="#5c1010" strokeWidth="0.5" />
    </svg>
  )
}

function Spear({ size }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-iron`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#eef0f3" />
          <stop offset="1" stopColor="#8d939b" />
        </linearGradient>
      </defs>
      <g transform="rotate(40 16 16)">
        {/* Wooden shaft and the iron spike at its foot */}
        <rect x="15.1" y="10" width="1.8" height="19" rx="0.6" fill="#7a4a1e" stroke="#4a2a0e" strokeWidth="0.4" />
        <path d="M15.1 29 L16 31.5 L16.9 29 Z" fill="#8d939b" stroke="#4d5259" strokeWidth="0.4" />
        {/* Leaf-shaped iron head and its brass binding */}
        <path
          d="M16 0.8 C18.6 4.4 18.8 8.4 16 11.4 C13.2 8.4 13.4 4.4 16 0.8 Z"
          fill={`url(#${id}-iron)`}
          stroke="#4d5259"
          strokeWidth="0.5"
        />
        <path d="M16 2.6 V10" stroke="#6b7078" strokeWidth="0.4" />
        <rect x="14.6" y="10.6" width="2.8" height="1.8" rx="0.4" fill="#c9a24a" stroke="#6b4c0c" strokeWidth="0.4" />
      </g>
    </svg>
  )
}

/**
 * Render the reward picture for an ending.
 *
 * @param {object} props
 * @param {string} props.endingId 'friend', 'citizen' or 'exile'.
 * @param {number} [props.size=28] Width and height in pixels.
 * @returns {import('react').JSX.Element|null}
 */
function RewardIcon({ endingId, size = 28 }) {
  if (endingId === 'friend') return <LaurelWreath size={size} />
  if (endingId === 'citizen') return <RomanCoin metal="gold" size={size} />
  if (endingId === 'exile') return <Spear size={size} />
  return null
}

export default RewardIcon
