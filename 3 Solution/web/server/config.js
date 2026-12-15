/**
 * @fileoverview Defines server environment settings, data paths, and story progression rules.
 */
import path from 'node:path'

// Settings for the server and the story, in one place.

// Where the server listens (can be changed in a .env file; see .env.example)
export const PORT = Number(process.env.PORT) || 3001
export const HOST = process.env.HOST || '127.0.0.1'

// Password for the staff page (R-SEC-10), set in .env. Left empty, the staff page is switched off.
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ''

// Where everything is saved. Paths are relative to the folder the server is started from.
export const DATA_DIR = path.resolve('data')
export const DIALOGUE_DIR = path.join(DATA_DIR, 'dialogue')
export const ENDINGS_PATH = path.join(DATA_DIR, 'endings.json')

// Each browser's story is kept in a folder of its own under data/visitors/ (see utils/visitor.js):
//   chat-history/<chapter>/<chat>.json   its saved conversations
//   players/player.json                  its progress: favour, which chapters are open, the
//                                        questions asked in each chapter and the ending
// The progress record is shared by all of that browser's chats, so starting or deleting a chat
// never resets favour or unlocks, and a question only earns favour once per chapter however many
// chats it's asked in. Only the server changes it, so it can't be edited from the browser.
export const VISITORS_DIR = path.join(DATA_DIR, 'visitors')
// A visitor's story is deleted once nothing in it has changed for this many days (R-SEC-03)
export const VISITOR_RETENTION_DAYS = Number(process.env.VISITOR_RETENTION_DAYS) || 30

// HTTPS (R-SEC-06): give the certificate and its private key to serve the API over HTTPS.
// Leave them out to use plain HTTP, e.g. on your own computer or behind a host that adds HTTPS.
export const TLS_CERT_FILE = process.env.TLS_CERT_FILE || ''
export const TLS_KEY_FILE = process.env.TLS_KEY_FILE || ''
// Set when the server sits behind a proxy or host that handles HTTPS, so the rate limits see each
// visitor's real address instead of the proxy's (the number of proxies in front, usually 1)
export const TRUST_PROXY = Number(process.env.TRUST_PROXY) || 0

// The story's chapters in order, and how many questions complete one. A chapter unlocks once
// the one before it has this many questions asked.
export const CHAPTER_IDS = ['chapter-1', 'chapter-2', 'chapter-3', 'chapter-4']
export const CHAPTER_LENGTH = 10
// Extra conditions for unlocking a chapter, on top of finishing the one before it
export const CHAPTER_REQUIREMENTS = {
  'chapter-3': { minFavour: 50 },
}

export const STARTING_FAVOUR = 20

// Endings. The story ends after all of the final chapter's questions have been asked, with an
// ending chosen by favour. It also ends early, in exile, if favour sits at 0% for
// ZERO_FAVOUR_LIMIT questions in a row. Ending text lives in data/endings.json.
export const FINAL_CHAPTER_ID = CHAPTER_IDS.at(-1)
export const ZERO_FAVOUR_LIMIT = 5
export const LOW_ENDING_BELOW = 20
export const HIGH_ENDING_FROM = 80
// Saying goodbye to Augustus ("bye", "farewell"), then yes when he asks if you're sure, ends the
// story early with this ending
export const FAREWELL_ENDING = 'citizen'

// Oldest chats are deleted once a chapter has more than this many
export const MAX_SAVED_CHATS_PER_CHAPTER = 50
