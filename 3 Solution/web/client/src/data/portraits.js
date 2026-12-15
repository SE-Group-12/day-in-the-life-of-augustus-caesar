/**
 * @fileoverview Maps Augustus's portrait assets and accessible descriptions to story states.
 */
import augustusPortrait from '../assets/augustus-portrait.png'
import augustusAngry from '../assets/augustus-angry.png'
import augustusStern from '../assets/augustus-stern.png'
import augustusSceptical from '../assets/augustus-sceptical.png'
import augustusBored from '../assets/augustus-bored.png'
import augustusFrustrated from '../assets/augustus-frustrated.png'
import augustusHaughty from '../assets/augustus-haughty.png'
import augustusInspired from '../assets/augustus-inspired.png'
import augustusProud from '../assets/augustus-proud.png'
import augustusThoughtful from '../assets/augustus-thoughtful.png'
import augustusPleased from '../assets/augustus-pleased.png'
import augustusMoved from '../assets/augustus-moved.png'

// Augustus' expressions, each with a description for screen readers.

// Augustus' default expression, used at the start and after neutral replies.
export const neutralPortrait = { src: augustusPortrait, alt: 'Augustus, calm, wearing a golden laurel wreath' }

// Expressions shown when a reply loses favour. One is picked at random each time.
export const displeasedPortraits = [
  { src: augustusAngry, alt: 'Augustus, shouting in anger' },
  { src: augustusStern, alt: 'Augustus, frowning sternly' },
  { src: augustusSceptical, alt: 'Augustus, looking sceptical' },
  { src: augustusBored, alt: 'Augustus, resting his chin on his hand, bored' },
  { src: augustusFrustrated, alt: 'Augustus, hand to his forehead in frustration' },
  { src: augustusHaughty, alt: 'Augustus, looking down his nose, unimpressed' },
]

// Expressions shown when a reply gains favour. One is picked at random each time.
export const pleasedPortraits = [
  { src: augustusInspired, alt: 'Augustus, gazing upward, inspired' },
  { src: augustusProud, alt: 'Augustus, chin raised with a proud smile' },
  { src: augustusThoughtful, alt: 'Augustus, hand to his chin, considering your words' },
  { src: augustusPleased, alt: 'Augustus, smiling, pleased' },
]

// Augustus' face for each ending (the server decides which ending the player gets)
export const endingPortraits = {
  exile: { src: augustusAngry, alt: 'Augustus, shouting in anger' },
  citizen: neutralPortrait,
  friend: { src: augustusMoved, alt: 'Augustus, eyes lowered, quietly moved' },
}
