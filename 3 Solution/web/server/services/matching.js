// Working out what the player asked, and which of Augustus' replies to give.
// The dialogue files (data/dialogue/*.json) list topics with weighted keywords and replies.
import { isInappropriate } from './moderation.js'
import { detectLeaveAnswer, detectSmallTalk, smallTalkReply } from './smallTalk.js'

// Replies that aren't answers to a question: a refusal, small talk, or Augustus asking what the
// player meant. They earn no progress and never count as a topic asked.
export const NOT_QUESTION_TOPICS = new Set(['refusal', 'small-talk', 'clarify'])

/**
 * Whether a reply answered a real question about a topic (not small talk, a refusal, a request
 * for clarification or the fallback).
 *
 * @param {string} topicId The reply's topic id.
 * @returns {boolean} True for one of the dialogue file's topics.
 */
export const isTopic = (topicId) => Boolean(topicId) && topicId !== 'fallback' && !NOT_QUESTION_TOPICS.has(topicId)

// Determine Augustus' mood based on his favour score
export function getMoodBand(favour) {
  if (favour < 20) return 'low'
  if (favour >= 50) return 'high'
  return 'mid'
}

// Clean the user's text
export function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

// Common words ignored when comparing a typed question to the suggested ones
const STOP_WORDS = new Set([
  'a', 'about', 'all', 'am', 'an', 'and', 'are', 'been', 'but', 'by', 'can', 'did', 'didn', 'do', 'does',
  'for', 'from', 'had', 'has', 'have', 'haven', 'how', 'i', 'in', 'is', 'it', 'just', 'me', 'my', 'of',
  'on', 'or', 'own', 's', 'so', 'than', 't', 'tell', 'that', 'the', 'to', 'was', 'wasn', 'were', 'what',
  'when', 'who', 'why', 'with', 'you', 'your', 're',
])

export function contentWords(text) {
  return new Set(tokenize(text).filter((word) => !STOP_WORDS.has(word)))
}

// Find the suggested question a typed message is closest to, if it is close enough.
// e.g. "was Caesar your father" matches "Was Julius Caesar your father?" (2 of its 3 key words,
// including "father", one of that topic's keywords). "Tell me about Julius Caesar" does not, because
// it only shares names, so it goes to the general Caesar topic instead.
export function closestSuggestion(dialogue, message) {
  const typed = contentWords(message)
  const topics = Array.isArray(dialogue?.topics) ? dialogue.topics : []
  let best = null
  let bestRatio = 0

  for (const item of dialogue?.suggestedReplies || []) {
    if (typeof item.text !== 'string') continue
    const words = contentWords(item.text)
    if (words.size === 0) continue
    const sharedWords = [...words].filter((word) => typed.has(word))
    const shared = sharedWords.length
    const ratio = shared / words.size
    const topic = topics.find((t) => t.id === item.topicId)
    const topicKeywords = new Set((topic?.keywords || []).map((entry) => entry.word.toLowerCase()))
    const sharesKeyword = sharedWords.some((word) => topicKeywords.has(word))
    if (shared >= 2 && ratio >= 0.6 && sharesKeyword && ratio > bestRatio) {
      best = item
      bestRatio = ratio
    }
  }

  return best
}

const FOLLOW_UP_WORDS = new Set([
  'they',
  'them',
  'their',
  'it',
  'its',
  'that',
  'this',
  'why',
  'how',
  'more',
  'else',
  'again',
  'explain',
  'elaborate',
])

// Words that say nothing about what the player wants to know, e.g. "ok", "yes" or "hmm"
const VAGUE_WORDS = new Set([
  'ok', 'okay', 'k', 'yes', 'yeah', 'yep', 'no', 'nope', 'nah', 'hmm', 'hm', 'um', 'umm', 'uh', 'er',
  'huh', 'sure', 'really', 'interesting', 'cool', 'wow', 'alright', 'fine', 'right', 'go', 'on',
  'continue', 'question', 'something', 'anything', 'things', 'thing', 'stuff', 'lol', 'idk', 'know',
  'mean', 'meant', 'say', 'said', 'ask',
])

// Track topic counts
export function analyzeConversationHistory(dialogue, messages) {
  const topicCounts = new Map()
  let lastTopicId = null

  const recordTopic = (topicId) => {
    if (!isTopic(topicId)) return
    topicCounts.set(topicId, (topicCounts.get(topicId) || 0) + 1)
    lastTopicId = topicId
  }

  for (const message of messages || []) {
    if (message.topicId) {
      recordTopic(message.topicId)
      continue
    }

    if (message.speaker === 'You') {
      const text = String(message.text || '').trim().toLowerCase()
      const match = (dialogue?.suggestedReplies || []).find(
        (item) => item.text?.toLowerCase() === text,
      )
      if (match?.topicId) {
        recordTopic(match.topicId)
      }
    }
  }

  return { topicCounts, lastTopicId }
}

// Topic ids already covered in this chat. Older messages saved without a topicId are matched by text.
export function getAskedTopicIds(dialogue, messages) {
  return new Set(analyzeConversationHistory(dialogue, messages).topicCounts.keys())
}

export function isLikelyFollowUp(tokens) {
  if (tokens.length === 0) return false
  if (tokens.length <= 4 && tokens.some((word) => FOLLOW_UP_WORDS.has(word))) {
    return true
  }
  return tokens.some((word) => ['they', 'them', 'their', 'again', 'elaborate'].includes(word))
}

export function buildHint(topics, topicCounts) {
  const unasked = topics.filter((topic) => topic.hint && !(topicCounts.get(topic.id) > 0))
  if (unasked.length === 0) return ''

  const picks = [...unasked]
    .sort(() => Math.random() - 0.5)
    .slice(0, 3)
    .map((topic) => topic.hint)
  const list =
    picks.length === 1
      ? picks[0]
      : `${picks.slice(0, -1).join(', ')} or ${picks.at(-1)}`
  return ` Perhaps ask me of ${list}.`
}

// "Do you ask of X, or of Y?" from the topics' hints
function listHints(topics) {
  const hints = topics.map((topic) => topic.hint)
  return hints.length === 1 ? hints[0] : `${hints.slice(0, -1).join(', of ')}, or of ${hints.at(-1)}`
}

// Augustus' refusal of an inappropriate message (R-CB-10), sterner when he is displeased
const REFUSALS = {
  low: 'Enough. I will not answer such words, and I will remember that you spoke them.',
  mid: 'I will not answer that. Speak to the Princeps with the respect his office deserves, and ask me of Rome.',
  high: 'That is beneath you, friend, and I will not answer it. Ask me something worthy of our talk.',
}
const REFUSAL_FAVOUR_CHANGE = -5

// Said before a question's answer when it was already asked in another chat of the same chapter
export const ALREADY_ANSWERED_PREFIX = 'I have answered this already, but I will indulge you.'

// The first sentence of an earlier answer, to remind the player of it without repeating it all
function firstSentence(text) {
  const answer = String(text).replace(ALREADY_ANSWERED_PREFIX, '').trim()
  const match = answer.match(/^.*?[.!?](?=\s|$)/)
  return (match ? match[0] : answer).trim()
}

// Pick the reply Augustus uses and his favour change, based on the weighted keywords, history context, and mood
export function resolveReply(dialogue, message, currentFavour, messages = []) {
  const mood = getMoodBand(currentFavour)
  const normalized = message.trim().toLowerCase()
  const tokens = tokenize(message)
  const topics = Array.isArray(dialogue?.topics) ? dialogue.topics : []
  const { topicCounts, lastTopicId } = analyzeConversationHistory(dialogue, messages)

  // Explicit, hateful, graphic or abusive messages are refused (R-CB-09, R-CB-10)
  if (isInappropriate(message)) {
    return { topicId: 'refusal', mood, speech: REFUSALS[mood], favourChange: REFUSAL_FAVOUR_CHANGE, source: '' }
  }

  // After a goodbye Augustus asks "You wish to leave?": yes ends the story, no carries on, and
  // anything else is answered as normal (and the question is dropped)
  const smallTalkReplyFor = (kind) => ({
    topicId: 'small-talk',
    smallTalk: kind,
    mood,
    speech: smallTalkReply(kind, mood, (messages || []).filter((m) => m.topicId === 'small-talk' && m.speaker === 'You').length),
    favourChange: 0,
    source: '',
  })
  const lastAugustus = [...(messages || [])].reverse().find((m) => m.speaker === 'Augustus')
  if (lastAugustus?.confirmLeave) {
    const answer = detectLeaveAnswer(tokens)
    if (answer === 'yes') return smallTalkReplyFor('leave')
    if (answer === 'no') return smallTalkReplyFor('stay')
  }

  // Greetings, thanks and goodbyes get a reply in kind (R-CB-06)
  const smallTalk = detectSmallTalk(tokens)
  if (smallTalk) return smallTalkReplyFor(smallTalk)

  const isTopicUnlocked = (topic) => {
    const reqs = Array.isArray(topic?.requiresTopics) ? topic.requiresTopics : []
    return reqs.every((reqId) => (topicCounts.get(reqId) || 0) > 0)
  }

  const availableTopics = topics.filter(isTopicUnlocked)

  const suggestedMatch =
    (Array.isArray(dialogue?.suggestedReplies)
      ? dialogue.suggestedReplies.find(
          (item) => typeof item.text === 'string' && item.text.toLowerCase() === normalized,
        )
      : null) || closestSuggestion(dialogue, message)

  let chosenTopic = null

  if (suggestedMatch?.topicId) {
    chosenTopic = availableTopics.find((t) => t.id === suggestedMatch.topicId) || null
  }

  // Every topic's score, kept to spot a message that could mean more than one (R-CB-03)
  const scores = new Map()

  if (!chosenTopic) {
    let bestScore = 0
    const followUpTurn = isLikelyFollowUp(tokens)

    for (const topic of availableTopics) {
      let score = 0
      const keywords = Array.isArray(topic.keywords) ? topic.keywords : []

      for (const entry of keywords) {
        const kw = entry.word.toLowerCase()
        const weight = Number(entry.weight) || 1

        if (kw.includes(' ') ? normalized.includes(kw) : tokens.includes(kw)) {
          score += weight
        }
      }

      if (lastTopicId === topic.id && followUpTurn) {
        score += 2
      }

      scores.set(topic, score)
      const minRequired = Number(topic.minScore) || 1
      if (score >= minRequired && score > bestScore) {
        bestScore = score
        chosenTopic = topic
      }
    }
  }

  // Clarification (R-CB-03): ask what the player meant instead of guessing
  const clarify = (speech) => ({ topicId: 'clarify', mood, speech, favourChange: 0, source: '' })
  const hinted = (topic) => typeof topic.hint === 'string' && topic.hint.length > 0

  if (chosenTopic && scores.size > 0) {
    // The message fits two or more topics equally well, e.g. "Agrippa and his death or his fleet".
    // Prefer one not asked yet in this chat; if several are, ask which one was meant.
    const best = scores.get(chosenTopic)
    const tied = [...scores]
      .filter(([topic, score]) => score === best && score >= (Number(topic.minScore) || 1))
      .map(([topic]) => topic)
    const unaskedTied = tied.filter((topic) => !(topicCounts.get(topic.id) > 0))
    if (unaskedTied.length > 1 && unaskedTied.every(hinted)) {
      return clarify(`Your question could mean more than one thing. Do you ask of ${listHints(unaskedTied.slice(0, 3))}?`)
    }
    if (tied.length > 1 && unaskedTied.length > 0) chosenTopic = unaskedTied[0]
  }

  if (!chosenTopic) {
    // Nothing but words like "why", "more" or "it", e.g. "why?" or "tell me more"
    const meaningful = [...contentWords(message)].filter((word) => !FOLLOW_UP_WORDS.has(word) && !VAGUE_WORDS.has(word))
    if (meaningful.length === 0) {
      const lastTopic = topics.find((topic) => topic.id === lastTopicId)
      const about = lastTopic && hinted(lastTopic)
        ? `If you ask further of ${lastTopic.hint}, I have told you what I know of it. Ask me plainly what else you wish to know.`
        : 'Ask me plainly what you wish to know.'
      return clarify(`Your meaning is unclear to me. ${about}${buildHint(availableTopics, topicCounts)}`.trim())
    }

    // Close to a topic, but not enough to be sure, e.g. "Agrippa?" when there is more than one
    // thing to say about him
    const partial = [...scores]
      .filter(([topic, score]) => score >= 2 && hinted(topic))
      .sort((a, b) => b[1] - a[1])
      .map(([topic]) => topic)
      .slice(0, 2)
    if (partial.length > 0) {
      return clarify(`I am not certain what you mean. Do you ask of ${listHints(partial)}?`)
    }
  }

  // Already answered in this chat (R-CB-08): a short reminder instead of the whole answer again
  if (chosenTopic && topicCounts.get(chosenTopic.id) > 0) {
    // The first time it was answered (later times are reminders like this one)
    const earlier = (messages || []).find((m, i, list) =>
      m.speaker === 'Augustus' && list[i - 1]?.speaker === 'You' && list[i - 1]?.topicId === chosenTopic.id,
    )
    const reminder = earlier ? ` In short: "${firstSentence(earlier.text)}"` : ''
    return {
      topicId: chosenTopic.id,
      mood,
      speech: `I have told you of this already.${reminder} Look back over our talk for the rest, or ask me of something new.${buildHint(availableTopics, topicCounts)}`,
      favourChange: 0,
      source: '',
      repeatedInChat: true,
    }
  }

  const repeatCount = chosenTopic ? topicCounts.get(chosenTopic.id) || 0 : 0
  const responsePool = chosenTopic?.responses || dialogue?.fallbacks || {}

  const selected =
    (repeatCount > 0 && responsePool.repeat) ||
    responsePool[mood] ||
    responsePool.mid || {
      reply: 'An interesting question. In Rome, every answer carries a consequence.',
      favourChange: 0,
    }

  const hint = chosenTopic ? '' : buildHint(availableTopics, topicCounts)

  return {
    topicId: chosenTopic?.id || 'fallback',
    mood,
    // (Repeated questions get their "I have answered this already" note in the chat endpoint)
    speech: `${selected.reply}${hint}`.trim(),
    favourChange: Number(selected.favourChange) || 0,
    source: selected.source || '',
    // quote: the reply repeats words a source says he said (R-SR-06, R-HA-07)
    ...(selected.source && selected.quote ? { quote: true } : {}),
    // note: where historians disagree or the evidence is thin, a short note says so (R-HA-04)
    ...(selected.note ? { note: selected.note } : {}),
  }
}
