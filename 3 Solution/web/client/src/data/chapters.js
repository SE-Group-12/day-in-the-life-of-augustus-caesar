/**
 * @fileoverview Defines the client-visible story year, chapter metadata, and opening message.
 */
import forumTemple from '../assets/forum-temple.png'
import forumTempleDay from '../assets/forum-temple-day.png'
import palatineHouse from '../assets/palatine-house.png'
import forumTempleSunset from '../assets/forum-temple-sunset.png'

// The whole story takes place over a single day, late in Augustus' life
export const STORY_YEAR = 'AD 12'

// Number of questions that complete a chapter. Players don't need to ask every suggested question.
// (The server enforces this: CHAPTER_LENGTH in server/config.js.)
export const CHAPTER_LENGTH = 10

// The story's chapters, in order. Each one's dialogue lives in server/data/dialogue/<id>.json.
export const chapters = [
  {
    id: 'chapter-1',
    numeral: 'I',
    title: 'First Light',
    tagline: 'The city awakens',
    background: forumTemple,
    location: 'THE ROMAN FORUM',
    sceneDescription: 'The Roman Forum at first light',
  },
  {
    id: 'chapter-2',
    numeral: 'II',
    title: 'The Senate',
    tagline: 'Among the senators',
    background: forumTempleDay,
    location: 'THE ROMAN FORUM',
    sceneDescription: 'The Roman Forum by day',
  },
  // minFavour is only shown to the player; the server enforces it (CHAPTER_REQUIREMENTS in server/config.js)
  {
    id: 'chapter-3',
    numeral: 'III',
    title: 'The House of Augustus',
    tagline: 'Family and heirs',
    background: palatineHouse,
    location: 'THE PALATINE',
    sceneDescription: "Augustus' house on the Palatine at sunset",
    minFavour: 50,
  },
  {
    id: 'chapter-4',
    numeral: 'IV',
    title: 'Legacy',
    tagline: 'What Rome remembers',
    background: forumTempleSunset,
    location: 'THE ROMAN FORUM',
    sceneDescription: 'The Roman Forum at sunset',
  },
]

// Shown until the server sends the chapter's real opening line
export const initialMessages = [
  { speaker: 'Augustus', text: 'Salve, stranger. I am Augustus, Princeps of Rome. What would you know of my city?' },
]
