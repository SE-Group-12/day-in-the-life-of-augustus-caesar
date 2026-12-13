// Greetings, thanks, goodbyes and "how are you" (R-CB-06). A message counts as small talk only
// when it is nothing else: "hello" or "thank you, Augustus" is small talk, but "hello, tell me
// about Agrippa" is a question and goes to the dialogue files as usual.

// Words that mark each kind of small talk, checked in this order
const KINDS = [
  { kind: 'thanks', words: ['thanks', 'thank', 'thx', 'ty', 'cheers', 'grateful', 'appreciate', 'appreciated', 'gratias'] },
  { kind: 'farewell', words: ['bye', 'goodbye', 'farewell', 'vale', 'goodnight', 'later', 'cya'] },
  { kind: 'wellbeing', phrases: ['how are you', 'how r u', 'how are u', 'how is your day', 'how s your day', 'how do you do', 'are you well', 'are you ok', 'are you okay', 'you alright', 'how have you been', 'how you doing', 'what s up', 'whats up', 'sup'] },
  { kind: 'greeting', words: ['hi', 'hello', 'hey', 'heya', 'hiya', 'howdy', 'greetings', 'salve', 'ave', 'yo', 'hail', 'welcome'], phrases: ['good morning', 'good afternoon', 'good evening', 'good day', 'nice to meet you', 'pleased to meet you', 'an honour', 'an honor'] },
]

// Words that can go with small talk without turning it into a question
const FILLER = new Set([
  'a', 'and', 'are', 'augustus', 'caesar', 'emperor', 'princeps', 'sir', 'sire', 'lord', 'my', 'great',
  'mighty', 'noble', 'dear', 'there', 'you', 'u', 'your', 'very', 'so', 'much', 'lot', 'lots', 'for',
  'the', 'that', 'this', 'answer', 'answers', 'talk', 'chat', 'it', 'is', 'was', 'to', 'meet', 'nice',
  'pleased', 'an', 'honour', 'honor', 'good', 'morning', 'afternoon', 'evening', 'day', 'night', 'how',
  'do', 'doing', 'today', 'well', 'ok', 'okay', 'alright', 'r', 'have', 'been', 'what', 's', 'up', 'i',
  'again', 'now', 'see', 'ya', 'later', 'then', 'all', 'oh', 'please', 'indeed', 'friend', 'octavian',
  'too', 'also', 'appreciate', 'appreciated', 'kind', 'kindly', 'help', 'time', 'everything', 'once',
  'more', 'nice', 'speak', 'speaking', 'with', 'me', 'we', 'us', 'our', 'it', 'its', 'twas',
])

// Augustus' replies. Each mood has a few, used in turn so he doesn't repeat himself (R-CB-08).
const REPLIES = {
  greeting: {
    low: [
      'You greet me, yet you have tried my patience. Ask your question and be brief.',
      'Yes, yes. Greetings. What is it you want?',
    ],
    mid: [
      'Salve, citizen. Few are granted an audience with the Princeps, so do not waste it. What would you ask of me?',
      'Ave. You find me between the Senate and the business of the empire. Speak, what would you know?',
      'Greetings once more. Ask me of my life, my family or the affairs of Rome.',
    ],
    high: [
      'Salve, my friend! It gladdens me to see you again. What shall we speak of?',
      'Ave! Sit, and ask me whatever you wish. I have time for you.',
    ],
  },
  wellbeing: {
    low: [
      'My health is a matter of state, and no concern of yours. Ask a proper question.',
      'I am as well as a man can be when his time is wasted.',
    ],
    mid: [
      'I am well, though my health has never been strong. The cares of Rome weigh on any man. But you came to ask me something, surely?',
      'Well enough, thank you. A simple breakfast of bread and figs, and the day\'s work begins. What would you ask?',
      'I keep well by living simply. Now, what is on your mind?',
    ],
    high: [
      'All the better for your company! I am well, and glad of the conversation. What shall we discuss?',
      'Well indeed, my friend, and kind of you to ask. Few remember to. What would you like to know?',
    ],
  },
  thanks: {
    low: [
      'Your thanks are noted. Your questions could be better.',
      'Gratitude costs little. Show me better questions instead.',
    ],
    mid: [
      'You are welcome. The Princeps does not forget good manners. Is there more you wish to know?',
      'It is my duty to Rome to be understood. Ask me more, if you wish.',
      'You are welcome, citizen. What else would you know?',
    ],
    high: [
      'It is my pleasure, friend. Few listen as well as you do. Ask me anything more.',
      'No thanks are needed between friends. What else shall I tell you?',
    ],
  },
  // Saying goodbye ends the story, so he checks first (see detectLeaveAnswer and routes/chat.js)
  farewell: {
    low: ['Leaving already? If you go now, our audience is over. Say yes to take your leave, or ask me something more.'],
    mid: ['You wish to leave? If you go now, our conversation is over. Say yes to take your leave, or ask me something more.'],
    high: ['Leaving so soon, my friend? If you go now, our talk is over. Say yes to take your leave, or stay and ask me more.'],
  },
  // They said yes: his parting words, before the ending
  leave: {
    low: ['Go, then. Rome has other petitioners.'],
    mid: ['Very well. Vale, citizen.'],
    high: ['Then I will not keep you. Vale, my friend.'],
  },
  // They changed their mind
  stay: {
    low: ['Then stop wasting my time and ask your question.'],
    mid: ['Good. Then ask what you will.', 'Then stay, and ask me more.'],
    high: ['I am glad of it! What else shall we speak of?', 'Good, stay a while. What would you know?'],
  },
}

// Answers to "You wish to leave?". Every word must come from these lists, and at least one must
// be a real yes or no, so "yes, but why did Caesar adopt you?" is still treated as a question.
const YES_WORDS = new Set(['yes', 'yeah', 'yep', 'yup', 'y', 'sure', 'ok', 'okay', 'indeed', 'certainly', 'confirm', 'leave', 'go', 'going'])
const NO_WORDS = new Set(['no', 'nope', 'nah', 'stay', 'wait', 'cancel', 'staying', 'not'])
const ANSWER_FILLER = new Set([
  'i', 'do', 'am', 'm', 'im', 'want', 'to', 'please', 'really', 'sir', 'augustus', 'caesar', 'will', 'll',
  'don', 't', 'dont', 'actually', 'never', 'mind', 'sorry', 'let', 'me', 'now', 'yet', 'so', 'must', 'have',
  'thank', 'thanks', 'you', 'princeps', 'emperor', 'sire', 'lord', 'my', 'of', 'course', 'think', 'would',
  'like', 'rather', 'just', 'a', 'bit', 'longer', 'more', 'here',
])

/**
 * Read the player's answer after Augustus has asked "You wish to leave?".
 *
 * @param {string[]} tokens The message as lower-case words.
 * @returns {'yes'|'no'|null} Their answer, or null if the message is something else (a question).
 */
export function detectLeaveAnswer(tokens) {
  if (tokens.length === 0) return null
  const known = tokens.every((t) => YES_WORDS.has(t) || NO_WORDS.has(t) || ANSWER_FILLER.has(t))
  if (!known) return detectSmallTalk(tokens) === 'farewell' ? 'yes' : null
  // "no", "not yet", "I don't want to leave" or "never mind" all mean stay
  if (tokens.some((t) => NO_WORDS.has(t)) || tokens.includes('never') || tokens.includes('don') || tokens.includes('dont')) return 'no'
  return tokens.some((t) => YES_WORDS.has(t)) ? 'yes' : null
}

function phraseIn(text, phrase) {
  return ` ${text} `.includes(` ${phrase} `)
}

/**
 * Work out whether a message is only small talk, and which kind.
 *
 * @param {string[]} tokens The message as lower-case words (see tokenize in matching.js).
 * @returns {'greeting'|'wellbeing'|'thanks'|'farewell'|null} The kind of small talk, or null.
 */
export function detectSmallTalk(tokens) {
  if (tokens.length === 0) return null
  const text = tokens.join(' ')
  const matched = KINDS.find(
    ({ words = [], phrases = [] }) =>
      tokens.some((token) => words.includes(token)) || phrases.some((phrase) => phraseIn(text, phrase)),
  )
  if (!matched) return null

  // Every word must be small talk or filler, or the message is a real question
  const smallTalkWords = new Set(KINDS.flatMap(({ words = [], phrases = [] }) => [...words, ...phrases.flatMap((p) => p.split(' '))]))
  const onlySmallTalk = tokens.every((token) => smallTalkWords.has(token) || FILLER.has(token))
  return onlySmallTalk ? matched.kind : null
}

/**
 * Augustus' reply to small talk.
 *
 * @param {string} kind The kind of small talk (from detectSmallTalk).
 * @param {'low'|'mid'|'high'} mood Augustus' mood.
 * @param {number} timesBefore How many small-talk replies he has already given in this chat.
 * @returns {string} His reply.
 */
export function smallTalkReply(kind, mood, timesBefore) {
  const replies = REPLIES[kind][mood] || REPLIES[kind].mid
  return replies[timesBefore % replies.length]
}
