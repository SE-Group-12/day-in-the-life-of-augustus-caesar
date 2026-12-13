// Working out what the player asked, and which of Augustus' replies to give.
// The dialogue files (data/dialogue/*.json) list topics with weighted keywords and replies.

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

// Track topic counts
export function analyzeConversationHistory(dialogue, messages) {
  const topicCounts = new Map()
  let lastTopicId = null

  const recordTopic = (topicId) => {
    if (!topicId || topicId === 'fallback') return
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

// Pick the reply Augustus uses and his favour change, based on the weighted keywords, history context, and mood
export function resolveReply(dialogue, message, currentFavour, messages = []) {
  const mood = getMoodBand(currentFavour)
  const normalized = message.trim().toLowerCase()
  const tokens = tokenize(message)
  const topics = Array.isArray(dialogue?.topics) ? dialogue.topics : []
  const { topicCounts, lastTopicId } = analyzeConversationHistory(dialogue, messages)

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

      const minRequired = Number(topic.minScore) || 1
      if (score >= minRequired && score > bestScore) {
        bestScore = score
        chosenTopic = topic
      }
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
      source: 'Roman Historical Records',
    }

  const hint = chosenTopic ? '' : buildHint(availableTopics, topicCounts)

  return {
    topicId: chosenTopic?.id || 'fallback',
    mood,
    // (Repeated questions get their "I have answered this already" note in the chat endpoint)
    speech: `${selected.reply}${hint}`.trim(),
    favourChange: Number(selected.favourChange) || 0,
    source: selected.source || '',
  }
}
