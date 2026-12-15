/**
 * @fileoverview Defines the rewards shown for story endings and their display order.
 */
// A keepsake for each ending, shown in the top bar once it has been reached. They are kept when
// the story is restarted, so players can try to collect all three.

export const endingRewards = {
  friend: {
    name: 'Laurel wreath',
    description: 'Earned by becoming a Friend of Augustus',
  },
  citizen: {
    name: 'Coin of Augustus',
    description: 'Earned by leaving as a Citizen of Rome',
  },
  exile: {
    name: 'Guard’s spear',
    description: 'Earned by being sent into exile',
  },
}

// The order they sit in the top bar, best first
export const REWARD_ORDER = ['friend', 'citizen', 'exile']
