// Removes personal details players might type by accident, before a message is saved (R-SEC-12).
// Each kind is replaced with a note such as "[email address removed]", so the player can see
// that something was taken out and the rest of the question still makes sense.
//
// Only first-person phrases are matched for names and places ("my name is", "I live in"), so
// questions about Rome ("Where did Livia live?") are left alone.

// A name or place: up to four words, stopping early at words that start the rest of the sentence
// ("My name is Sam Smith and I..." removes only "Sam Smith")
const CONTINUES = String.raw`(?:and|but|or|i|im|i'm|so|because|who|what|why|how|when|where|did|do|does|was|were|is|are|can|could|will|would|tell|please|then|from|in|at|my|you|your)\b`
const NAME_OR_PLACE = String.raw`(?!${CONTINUES})[\w'-]+(?:[ \t]+(?!${CONTINUES})[\w'-]+){0,3}`

const RULES = [
  // Email addresses
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email address removed]'],

  // Payment card numbers: 13 to 19 digits, optionally in groups (checked before phone numbers)
  [/(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g, '[card number removed]'],

  // UK mobile and landline-style telephone numbers
  [/(?<!\w)(?:\+44\s?|0)(?:\d[\s().-]?){9,10}(?!\w)/g, '[telephone number removed]'],

  // UK postcodes, e.g. "SW1A 1AA" or "m1 1ae"
  [/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi, '[postcode removed]'],

  // Street addresses, e.g. "12 Baker Street" or "4a Mill Lane"
  [
    /\b\d+[a-z]?,?\s+(?:[A-Z][a-z]+\s+){1,3}(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|close|way|court|place|crescent|grove|gardens|terrace|hill|park)\b\.?/gi,
    '[address removed]',
  ],

  // Dates of birth written with slashes or dashes, e.g. 03/07/2011
  [/\b\d{1,2}[/-]\d{1,2}[/-](?:19|20)\d{2}\b/g, '[date removed]'],

  // "My name is Sam Smith", "I'm called Sam", "call me Sam"
  [
    // (not "call me on 0770..." or "call me back": numbers are caught above)
    new RegExp(String.raw`\b(my name is|my name's|i am called|i'm called|im called|call me)\s+(?!on\b|at\b|back\b|\[)${NAME_OR_PLACE}`, 'gi'),
    '$1 [name removed]',
  ],

  // "I live in Leeds", "I'm from Leeds", "my address is ..."
  [
    // (not "I'm from the future"; a postcode or address already removed above is left as it is)
    new RegExp(String.raw`\b(i live in|i live at|i live on|i'm from|im from|i am from|my address is|my house is (?:in|on|at))\s+(?!the\b|\[)${NAME_OR_PLACE}`, 'gi'),
    '$1 [location removed]',
  ],

  // "I go to Hillside Primary School", "my school is St Mary's Academy": up to five words ending in
  // school, academy or college, so the rest of the sentence is kept
  [
    /\b(i go to|i attend|i'm at|im at|my school is)\s+(?:[\w'-]+\s+){0,4}?(?:school|academy|college)\b/gi,
    '$1 [school removed]',
  ],
]

/**
 * Remove personal details from a message before it is saved.
 *
 * @param {string} message The player's message.
 * @returns {string} The message with any personal details replaced by a note.
 */
export function redactPersonalInformation(message) {
  return RULES.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), message)
}
