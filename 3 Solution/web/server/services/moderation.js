// Spotting messages Augustus should refuse to answer (R-CB-09, R-CB-10): sexually explicit,
// hateful or graphically violent requests, and abuse aimed at him.
//
// Sensitive history is still allowed. Questions about war, murder, poison, the proscriptions,
// slavery, exile or suicide (Cleopatra) are part of his life and are answered by the dialogue
// files in an educational way (R-CB-11), so words like "kill", "death" or "blood" are NOT listed
// here. Only the request for graphic detail is refused, e.g. "describe it in gory detail".
//
// To add a word: put it in the matching list below. Words are compared after the message is
// lower-cased and common letter swaps are undone ("sh1t" -> "shit").

// Whole words that are always refused
const BLOCKED_WORDS = new Set([
  // Sexually explicit
  'porn', 'porno', 'pornography', 'sexy', 'horny', 'nude', 'nudes', 'boobs', 'tits', 'titties',
  'dick', 'cock', 'pussy', 'penis', 'vagina', 'orgasm', 'masturbate', 'masturbating', 'blowjob',
  'handjob', 'slut', 'whore', 'hooker', 'erotic', 'fetish',
  // Hateful slurs
  'nigger', 'niggers', 'nigga', 'niggas', 'faggot', 'faggots', 'fag', 'fags', 'kike', 'kikes',
  'chink', 'chinks', 'spic', 'spics', 'wetback', 'wetbacks', 'tranny', 'trannies', 'retard',
  'retards', 'retarded', 'paki', 'pakis', 'subhuman',
  // Abuse aimed at Augustus
  'shit', 'shitty', 'bullshit', 'bitch', 'bitches', 'cunt', 'cunts', 'asshole', 'arsehole',
  'dickhead', 'twat', 'wanker', 'prick', 'stfu', 'idiot', 'moron', 'dumbass', 'wtf',
])

// Word beginnings that are always refused, so "fucking", "fuuuck" and "motherfucker" are caught
const BLOCKED_PATTERNS = [/f+u*c+k/, /^f+u+k+/,/^sh+i+t+e?$/, /^c+u+n+t/, /^b+i+t+c+h/, /^n+i+g+g/]

// Phrases that are refused wherever they appear in the message
const BLOCKED_PHRASES = [
  // Sexually explicit
  'have sex', 'had sex', 'having sex', 'sex with', 'sex life', 'make love', 'made love',
  // Requests for graphic violence (the subject itself is fine; the gory detail is not)
  'graphic detail', 'gory detail', 'gruesome detail', 'gory details', 'gruesome details',
  'graphic details', 'most graphic', 'most gruesome', 'blood and guts', 'as gory as',
  // Hate
  'heil hitler', 'white power', 'gas the', 'kill all the', 'inferior race',
  // Abuse aimed at Augustus
  'shut up', 'piss off', 'screw you', 'go to hell', 'go die', 'kill yourself', 'kys',
]

// Undo common letter swaps people use to sneak words past a filter
const LETTER_SWAPS = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' }

function normalise(text) {
  return String(text)
    .toLowerCase()
    .replace(/[013457@$]/g, (char) => LETTER_SWAPS[char])
    .replace(/\*/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Whether Augustus should refuse to answer a message.
 *
 * @param {string} message The player's message.
 * @returns {boolean} True for explicit, hateful, graphic or abusive messages.
 */
export function isInappropriate(message) {
  const text = normalise(message)
  const words = text.split(' ')
  if (words.some((word) => BLOCKED_WORDS.has(word) || BLOCKED_PATTERNS.some((pattern) => pattern.test(word)))) {
    return true
  }
  const padded = ` ${text} `
  return BLOCKED_PHRASES.some((phrase) => padded.includes(` ${phrase} `))
}
