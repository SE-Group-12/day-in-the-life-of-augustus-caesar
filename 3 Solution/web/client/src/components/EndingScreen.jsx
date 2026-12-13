import { useEffect, useRef } from 'react'
import guardSpear from '../assets/guard-spear.png'
import guardSword from '../assets/guard-sword.png'
import { endingPortraits, neutralPortrait } from '../data/portraits'
import { endingRewards } from '../data/rewards'
import { playVoiceBlip } from '../utils/sfx'
import RewardIcon from './RewardIcon'
import RomanCoin from './RomanCoin'
import TypewriterText from './TypewriterText'

// The end of the story: Augustus' closing speech over a dimmed game, with guards for exile and a
// coin for the citizen ending.

/**
 * Render the ending screen.
 *
 * @param {object} props
 * @param {{id: string, title: string, speech: string}} props.ending The ending the player reached.
 * @param {object} props.chapter The chapter it happened in (for the background).
 * @param {number} props.favour Final favour.
 * @param {string} props.rankName Final rank.
 * @param {boolean} props.firstTime Whether this ending was reached for the first time (its reward is new).
 * @returns {import('react').JSX.Element}
 */
function EndingScreen({ ending, chapter, favour, rankName, firstTime, onLookBack, onRestart }) {
  const reward = endingRewards[ending.id]
  const titleRef = useRef(null)
  // Keyboard and screen reader users start on the ending, not somewhere behind it
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div
      className={`ending-screen is-${ending.id}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ending-title"
    >
      <div className="ending-stage">
        <div className="ending-scene">
          <img className="ending-background" src={chapter.background} alt="" />
          {ending.id === 'exile' && (
            <>
              <img className="ending-guard is-left" src={guardSpear} alt="A Roman guard holding a spear" />
              <img className="ending-guard is-right" src={guardSword} alt="A Roman guard holding a sword" />
            </>
          )}
          <img
            className="ending-portrait"
            src={(endingPortraits[ending.id] || neutralPortrait).src}
            alt={(endingPortraits[ending.id] || neutralPortrait).alt}
          />
          {/* "Take this coin with my face on it" */}
          {ending.id === 'citizen' && (
            <RomanCoin
              metal="gold"
              size={132}
              className="ending-coin"
              label="The gold coin Augustus gives you, bearing his head and the words CAESAR AVGVSTVS DIVI F PATER PATRIAE"
            />
          )}
          <span className="scene-label">{chapter.location}</span>
        </div>

        <div className="ending-text">
          <p className="ending-eyebrow">THE END</p>
          <h2 id="ending-title" className="ending-title" ref={titleRef} tabIndex={-1}>
            {ending.title}
          </h2>
          <span className="chapter-transition-rule" aria-hidden="true" />
          <TypewriterText
            key={ending.speech}
            className="ending-speech"
            text={ending.speech}
            onLetter={playVoiceBlip}
            // The closing speech isn't a reply, so it can take its time (but not too long)
            maxDuration={7000}
          />
          <p className="ending-standing">
            You leave Augustus with {favour}% favour, as a {rankName}.
          </p>
          {reward && (
            <p className="ending-reward-note">
              <RewardIcon endingId={ending.id} size={30} />
              <span>
                {firstTime ? 'Reward earned' : 'Reward'}: <strong>{reward.name}</strong>
                {firstTime ? ', added to the top bar. Try for another ending to collect them all.' : ''}
              </span>
            </p>
          )}
          <div className="ending-actions">
            <button
              type="button"
              className="ending-button"
              onClick={onLookBack}
            >
              Look back on the day
            </button>
            <button type="button" className="ending-button is-primary" onClick={onRestart}>
              <span aria-hidden="true">↺</span> Begin again
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default EndingScreen
