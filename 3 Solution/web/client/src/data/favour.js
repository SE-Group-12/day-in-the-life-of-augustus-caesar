/**
 * @fileoverview Defines the favour thresholds and rank labels displayed by the client.
 */
// Favour settings and the ranks shown under the favour pillar.
// (The server decides favour; these only change what the page shows.)

export const STARTING_FAVOUR = 20
export const ENEMY_THRESHOLD = 10

export const favourRanks = [
  { name: 'Enemy', min: 0 },
  { name: 'Stranger', min: ENEMY_THRESHOLD },
  { name: 'Citizen', min: 35 },
  { name: 'Client', min: 50 },
  { name: 'Friend of Augustus', min: 80 },
]
