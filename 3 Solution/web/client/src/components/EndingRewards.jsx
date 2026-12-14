import { endingRewards, REWARD_ORDER } from '../data/rewards'
import RewardIcon from './RewardIcon'

// The rewards shelf in the top bar: one keepsake for each ending the player has reached.
// A reward earned during this visit pops in; ones from earlier visits are simply there.

/**
 * Render the rewards earned so far (nothing until the first ending).
 *
 * @param {object} props
 * @param {string[]} props.earned Ending ids reached.
 * @param {string[]} props.newlyEarned Ending ids reached during this visit (they animate in).
 * @returns {import('react').JSX.Element|null}
 */
function EndingRewards({ earned, newlyEarned }) {
  const shown = REWARD_ORDER.filter((id) => earned.includes(id))
  if (shown.length === 0) return null

  return (
    <ul className="ending-rewards" aria-label={`Endings reached: ${shown.length} of ${REWARD_ORDER.length}`}>
      {shown.map((id) => {
        const reward = endingRewards[id]
        return (
          <li
            key={id}
            className={`ending-reward is-${id}${newlyEarned.includes(id) ? ' is-new' : ''}`}
            title={`${reward.name}: ${reward.description}`}
          >
            <RewardIcon endingId={id} size={26} />
            <span className="sr-only">
              {reward.name}, {reward.description.toLowerCase()}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

export default EndingRewards
