import { useId } from 'react'
import augustusPortrait from '../assets/augustus-portrait.png'

// A coin of Augustus, drawn in SVG (R-UI-13). It's modelled on the silver denarius struck at
// Lugdunum (Lyon) in the last years of his reign: his laurelled head, with the legend
// CAESAR AVGVSTVS DIVI F PATER PATRIAE ("Caesar Augustus, son of the deified one, father of his
// country") running round the edge inside a beaded border.
//
// metal: 'gold' (an aureus), 'silver' (a denarius) or 'bronze'
// label: what screen readers hear; leave it out when the coin is only decoration

const METALS = {
  gold: { light: '#f6dc8a', mid: '#d4a73c', dark: '#8a6414', text: '#6b4c0c', tint: [0.95, 0.75, 0.3] },
  silver: { light: '#f4f4f0', mid: '#c4c3bd', dark: '#7c7b75', text: '#55544f', tint: [0.82, 0.82, 0.8] },
  bronze: { light: '#e9b98a', mid: '#b07443', dark: '#6c3f1d', text: '#55300f', tint: [0.85, 0.55, 0.32] },
}

const LEGEND = 'CAESAR · AVGVSTVS · DIVI · F · PATER · PATRIAE ·'

/**
 * Render an accessible, metal-styled Roman coin with a generated React identity.
 *
 * @param {object} props Component properties.
 * @param {'gold'|'silver'|'bronze'} [props.metal='gold'] Coin metal treatment.
 * @param {number} [props.size=120] Rendered width and height in pixels.
 * @param {string} [props.label] Accessible image label; omitted for decorative coins.
 * @param {string} [props.className=''] Optional CSS class names.
 * @returns {import('react').JSX.Element} The coin SVG.
 */
function RomanCoin({ metal = 'gold', size = 120, label, className = '' }) {
  const id = useId().replace(/:/g, '')
  const colours = METALS[metal] || METALS.gold
  const [r, g, b] = colours.tint

  return (
    <svg
      className={`roman-coin ${className}`}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <radialGradient id={`${id}-face`} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor={colours.light} />
          <stop offset="55%" stopColor={colours.mid} />
          <stop offset="100%" stopColor={colours.dark} />
        </radialGradient>
        {/* Turns the painted portrait into a raised, single-metal relief */}
        <filter id={`${id}-relief`} colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values={`${0.3 * r} ${0.59 * r} ${0.11 * r} 0 ${0.12 * r}
                     ${0.3 * g} ${0.59 * g} ${0.11 * g} 0 ${0.12 * g}
                     ${0.3 * b} ${0.59 * b} ${0.11 * b} 0 ${0.12 * b}
                     0 0 0 1 0`}
          />
          <feComponentTransfer>
            <feFuncR type="linear" slope="1.25" intercept="-0.05" />
            <feFuncG type="linear" slope="1.25" intercept="-0.05" />
            <feFuncB type="linear" slope="1.25" intercept="-0.05" />
          </feComponentTransfer>
        </filter>
        <clipPath id={`${id}-centre`}>
          <circle cx="100" cy="100" r="62" />
        </clipPath>
        {/* The legend runs clockwise round the coin, starting at the bottom left */}
        <path id={`${id}-legend`} d="M 100 100 m -76 0 a 76 76 0 1 1 152 0 a 76 76 0 1 1 -152 0" />
      </defs>

      <circle cx="100" cy="100" r="98" fill={colours.dark} />
      <circle cx="100" cy="100" r="94" fill={`url(#${id}-face)`} />
      {/* Beaded border, as on Roman coins */}
      <circle cx="100" cy="100" r="88" fill="none" stroke={colours.dark} strokeWidth="3" strokeDasharray="0.1 6.3" strokeLinecap="round" opacity="0.75" />

      <image
        href={augustusPortrait}
        x="26"
        y="30"
        width="148"
        height="148"
        preserveAspectRatio="xMidYMin slice"
        clipPath={`url(#${id}-centre)`}
        filter={`url(#${id}-relief)`}
        opacity="0.9"
      />
      <circle cx="100" cy="100" r="62" fill="none" stroke={colours.dark} strokeWidth="1.2" opacity="0.5" />

      {/* textLength spreads the legend evenly all the way round (the circle is about 477 units long) */}
      <text fill={colours.text} fontFamily="Georgia, serif" fontSize="12.5" fontWeight="700">
        <textPath href={`#${id}-legend`} startOffset="0" textLength="470" lengthAdjust="spacing">
          {LEGEND}
        </textPath>
      </text>
    </svg>
  )
}

export default RomanCoin
