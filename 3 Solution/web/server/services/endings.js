/**
 * @fileoverview Chooses story endings from favour and loads their configured text.
 */
import { ENDINGS_PATH, HIGH_ENDING_FROM, LOW_ENDING_BELOW } from '../config.js'
import { readJsonFile } from '../utils/files.js'

// Which ending the player gets, and its title and speech from data/endings.json.

export function chooseEnding(favour) {
  if (favour < LOW_ENDING_BELOW) return 'exile'
  if (favour >= HIGH_ENDING_FROM) return 'friend'
  return 'citizen'
}

export async function describeEnding(endingId) {
  if (!endingId) return null
  const endings = await readJsonFile(ENDINGS_PATH)
  return { id: endingId, ...endings[endingId] }
}
