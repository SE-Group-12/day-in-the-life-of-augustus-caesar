import { useEffect, useRef, useState } from 'react'
import './App.css'
import {
  deleteAllChats,
  deleteChat,
  getChat,
  getProgress,
  getSuggestions,
  INITIAL_LOAD_TIMEOUT_MS,
  listChats,
  REQUEST_TIMEOUT_MS,
  resetProgress,
  sendMessage,
} from './api/client'
import Annals from './components/Annals'
import AnnalsToast from './components/AnnalsToast'
import ChapterPanel from './components/ChapterPanel'
import ChapterTransition from './components/ChapterTransition'
import ChatLogPanel from './components/ChatLogPanel'
import EndingScreen from './components/EndingScreen'
import FavourPanel from './components/FavourPanel'
import PrivacyNotice from './components/PrivacyNotice'
import AdminPage from './components/AdminPage.jsx'
import TopBar from './components/TopBar'
import Tutorial from './components/Tutorial'
import TypewriterText from './components/TypewriterText'
import annalsEntries from './data/annalsEntries'
import { CHAPTER_LENGTH, chapters, initialMessages, STORY_YEAR } from './data/chapters'
import { favourRanks, STARTING_FAVOUR } from './data/favour'
import { displeasedPortraits, endingPortraits, neutralPortrait, pleasedPortraits } from './data/portraits'
import useLatestRef from './hooks/useLatestRef'
import useSidePanels from './hooks/useSidePanels'
import {
  chatStateFor,
  cleanChapterList,
  createNewChatId,
  DEFAULT_CHAT_ID,
  isQuestion,
  readProgress,
  saveProgress,
  unlockedEntryIds,
} from './utils/progress'
import { hashString, pickPortrait } from './utils/random'
import {
  isMuted,
  playChapter,
  playCoin,
  playEnding,
  playFavourDown,
  playFavourUp,
  playVoiceBlip,
  setMuted,
} from './utils/sfx'
import {
  activeChatKey,
  ANNALS_SEEN_KEY,
  clearEverything,
  clearSavedGame,
  readCachedChat,
  readStored,
  removeCachedChat,
  REWARDS_KEY,
  saveReward,
  SHORTCUTS_OFF_KEY,
  TUTORIAL_KEY,
  writeCachedChat,
  writeStored,
} from './utils/storage'

// The game screen: holds the game's state and connects the parts of the screen (components/)
// to the server (api/client.js).

// How long the "new entry" notification stays on screen (ms)
const ANNALS_TOAST_LENGTH = 6000

// Chapter transition timing (ms): the screen fades to the title card, the chapter swaps
// underneath while it's covered, then the card fades away. Must match the CSS animation length.
const TRANSITION_SWAP_AT = 1100
const TRANSITION_LENGTH = 3400

// After Augustus finishes typing his answer to the last question, how long the player has to
// read it before the ending screen opens (ms). They can also press Continue to open it sooner.
const ENDING_SCREEN_DELAY = 2500

/**
 * Render the complete Day in the Life of Augustus Caesar experience.
 *
 * @returns {import('react').JSX.Element} The application screen.
 */
function App() {
  const [chapterIndex, setChapterIndex] = useState(() => readProgress().chapterIndex)
  const [unlockedChapters, setUnlockedChapters] = useState(() => readProgress().unlockedChapters)
  const [skippedChapters, setSkippedChapters] = useState(() => readProgress().skippedChapters)
  // Questions asked in each chapter across all of its chats, from the server: { askedTopics, questions }
  const [chapterProgressMap, setChapterProgressMap] = useState(() => readProgress().chapterProgress)
  const furthestChapterIndex = Math.max(0, ...unlockedChapters)
  const chapter = chapters[chapterIndex]
  const nextChapter = chapters[chapterIndex + 1]

  const [chatId, setChatId] = useState(
    () => readStored(activeChatKey(chapter.id)) || DEFAULT_CHAT_ID,
  )
  const [savedChats, setSavedChats] = useState([])
  const [introText, setIntroText] = useState(initialMessages[0].text)

  const { chaptersOpen, setChaptersOpen, chatLogOpen, setChatLogOpen } = useSidePanels()
  const [chatsListOpen, setChatsListOpen] = useState(true)
  const [tutorialOpen, setTutorialOpen] = useState(() => !readStored(TUTORIAL_KEY))
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  // While the Annals is open: the entries that were new when it was opened (null when closed)
  const [annalsNewIds, setAnnalsNewIds] = useState(null)
  // A short notification when a question reveals a new entry: { titles } (null when hidden)
  const [annalsToast, setAnnalsToast] = useState(null)
  const [soundOn, setSoundOn] = useState(() => !isMuted())
  const annalsToastTimer = useRef(null)
  const [annalsSeen, setAnnalsSeen] = useState(() => {
    const saved = readStored(ANNALS_SEEN_KEY)
    return Array.isArray(saved) ? saved : []
  })

  const initialChatState = chatStateFor(chapter.id, chatId)

  // Favour belongs to the whole story, not to one chat, so it's the same whichever chat is open
  const [favour, setFavour] = useState(() => readProgress().favour ?? STARTING_FAVOUR)
  const [messages, setMessages] = useState(() => initialChatState.messages)
  const [reply, setReply] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [failedMessage, setFailedMessage] = useState('')
  const [speech, setSpeech] = useState(() => initialChatState.speech)
  const [favourChange, setFavourChange] = useState(null)
  const [portrait, setPortrait] = useState(neutralPortrait)
  // Only one question can be waiting for Augustus at a time (turn-based), but the player can still
  // switch chats or chapters while it waits (R-UI-10). sendingFrom is the chat that question is in.
  const [sending, setSending] = useState(false)
  // The server turned down what was typed: the message box is marked invalid until it changes
  const [inputError, setInputError] = useState(false)
  // What screen readers are told when something happens, e.g. Augustus' reply (R-ACC-04)
  const [announcement, setAnnouncement] = useState('')
  // The 1 and 2 keys for suggested questions, which the player can switch off
  const [shortcutsOn, setShortcutsOn] = useState(() => readStored(SHORTCUTS_OFF_KEY) !== true)
  const announceTimer = useRef(null)
  /**
   * Have screen readers read a message once. The text is cleared first and set a moment later, so
   * the same words (e.g. a repeated reply) are still read again.
   *
   * @param {string} text What to read out.
   * @returns {void}
   */
  function announce(text) {
    clearTimeout(announceTimer.current)
    setAnnouncement('')
    announceTimer.current = setTimeout(() => setAnnouncement(text), 100)
  }
  const [sendingFrom, setSendingFrom] = useState(null)
  const sendingHere = sending && sendingFrom?.chapterId === chapter.id && sendingFrom?.chatId === chatId
  // The chat on screen right now, readable from inside a request that finishes later
  const activeChatRef = useLatestRef({ chapterId: chapter.id, chatId })
  const [suggestions, setSuggestions] = useState([])
  const [transition, setTransition] = useState(null)
  const transitionTimers = useRef([])
  const chatHistoryRef = useRef(null)

  const [ending, setEnding] = useState(null)
  // Ending rewards for the top bar: every ending ever reached, and the ones reached this visit
  const [rewards, setRewards] = useState(() => {
    const stored = readStored(REWARDS_KEY)
    return Array.isArray(stored) ? stored : []
  })
  const [newRewards, setNewRewards] = useState([])
  const [endingScreenOpen, setEndingScreenOpen] = useState(false)
  const [endingRevealed, setEndingRevealed] = useState(false)
  const endingTimer = useRef(null)
  const endingPending = Boolean(ending) && !endingRevealed

  // The chat log reads oldest to newest (R-CF-08), so keep it scrolled to the newest message:
  // jump to the bottom when a message arrives, and stay there as the rest of the log appears,
  // unless the player has scrolled up to reread something
  useEffect(() => {
    const list = chatHistoryRef.current
    if (!chatLogOpen || !list) return undefined
    let pinned = true
    const toBottom = () => {
      if (pinned) list.scrollTop = list.scrollHeight
    }
    const onScroll = () => {
      pinned = list.scrollHeight - list.clientHeight - list.scrollTop < 40
    }
    toBottom()
    // New text in the log, or the log itself getting shorter (e.g. the saved-chats list above it opening)
    const observer = new MutationObserver(toBottom)
    observer.observe(list, { childList: true, subtree: true, characterData: true })
    const resizeObserver = new ResizeObserver(toBottom)
    resizeObserver.observe(list)
    list.addEventListener('scroll', onScroll)
    return () => {
      observer.disconnect()
      resizeObserver.disconnect()
      list.removeEventListener('scroll', onScroll)
    }
  }, [messages.length, chatLogOpen])

  const exchanges = messages.filter(isQuestion).length
  const rankIndex = favourRanks.findLastIndex((rank) => favour >= rank.min)
  const currentRank = favourRanks[rankIndex]
  const nextRank = favourRanks[rankIndex + 1]

  // A question counts as asked if it was asked in this chat or any other chat in this chapter
  const chapterRecord = chapterProgressMap[chapter.id]
  const playerMessages = messages.filter((message) => message.speaker === 'You')
  const askedTopicIds = new Set([
    ...(Array.isArray(chapterRecord?.askedTopics) ? chapterRecord.askedTopics : []),
    ...playerMessages.filter(isQuestion).map((message) => message.topicId).filter(Boolean),
  ])
  const chapterQuestions = Math.max(Number(chapterRecord?.questions) || 0, exchanges)

  // Every topic asked anywhere in the story, which decides what the Annals reveals
  const allAskedTopics = new Set([
    ...Object.values(chapterProgressMap).flatMap((record) =>
      Array.isArray(record?.askedTopics) ? record.askedTopics : [],
    ),
    ...askedTopicIds,
  ])
  const unlockedAnnalsIds = unlockedEntryIds(allAskedTopics)
  const newAnnalsIds = unlockedAnnalsIds.filter((id) => !annalsSeen.includes(id))
  const askedTexts = new Set(playerMessages.map((message) => message.text.trim().toLowerCase()))
  /**
   * Determine whether a suggested question has already been asked.
   *
   * @param {{topicId?: string, text: string}} item Suggested question.
   * @returns {boolean} True when the question or topic was already asked.
   */
  const isAsked = (item) =>
    askedTopicIds.has(item.topicId) || askedTexts.has(item.text.trim().toLowerCase())

  const isFinalChapter = chapterIndex === chapters.length - 1
  const chapterLength = isFinalChapter && suggestions.length > 0 ? suggestions.length : CHAPTER_LENGTH
  const progressCount = Math.min(
    isFinalChapter && suggestions.length > 0 ? suggestions.filter(isAsked).length : chapterQuestions,
    chapterLength,
  )
  const chapterProgress = Math.round((progressCount / chapterLength) * 100)
  const chapterComplete = progressCount >= chapterLength
  const nextChapterSkipped = skippedChapters.includes(chapterIndex + 1)
  const nextChapterLocked =
    Boolean(nextChapter?.minFavour) &&
    chapterComplete &&
    !unlockedChapters.includes(chapterIndex + 1) &&
    !nextChapterSkipped
  const continueIndex = unlockedChapters.filter((index) => index > chapterIndex).sort((a, b) => a - b)[0]
  const continueChapter = chapters[continueIndex]

  const chatExchanges = []
  messages.forEach((message, index) => {
    if (message.ending && !endingRevealed) return
    if (message.speaker === 'You') {
      chatExchanges.push({
        key: index,
        number: chatExchanges.filter((e) => e.question).length + 1,
        question: message,
      })
    } else {
      const last = chatExchanges.at(-1)
      if (last?.question && !last.answer) last.answer = message
      else chatExchanges.push({ key: index, number: 0, answer: message })
    }
  })

  const turnSeed = `${chapter.id}:${chatId}:${chapterQuestions}`
  /**
   * Select a suggested question for the requested favour tone.
   *
   * @param {'raise'|'lower'} tone Desired favour impact.
   * @returns {{text: string, topicId: string, tone: string, asked: boolean}|undefined} Selected suggestion.
   */
  const nextQuestion = (tone) => {
    const pool = suggestions.filter((item) => item.tone === tone)
    const unasked = pool.filter((item) => !isAsked(item))
    const options = unasked.length > 0 ? unasked : pool
    const pick = [...options].sort(
      (a, b) => hashString(`${turnSeed}:${a.text}`) - hashString(`${turnSeed}:${b.text}`),
    )[0]
    return pick && { ...pick, asked: unasked.length === 0 }
  }
  const shownReplies = [nextQuestion('raise'), nextQuestion('lower')].filter(Boolean)
  if (hashString(turnSeed) % 2 === 1) shownReplies.reverse()

  // Keyboard shortcut: press 1 or 2 to ask the matching suggested question. It presses the button
  // on screen, so it follows the same rules (nothing while sending, or when the button is hidden).
  // Ignored while typing in a text box, or while a pop-up covers the game.
  useEffect(() => {
    function handleShortcut(event) {
      if (!['1', '2'].includes(event.key) || event.ctrlKey || event.altKey || event.metaKey) return
      if (!document.querySelector('.suggested-replies[data-shortcuts="on"]')) return
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      if (document.querySelector('dialog[open], .tutorial-layer, .ending-screen, [inert] .suggested-replies')) return
      const button = document.querySelectorAll('.suggested-replies button')[Number(event.key) - 1]
      if (!button || button.disabled) return
      event.preventDefault()
      button.click()
    }
    document.addEventListener('keydown', handleShortcut)
    return () => document.removeEventListener('keydown', handleShortcut)
  }, [])

    useEffect(() => {
      let ignore = false
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), INITIAL_LOAD_TIMEOUT_MS)

      /**
       * Load shared favour and chapter progress from the backend.
       *
       * @returns {Promise<void>}
       */
      async function loadProgressFromServer() {
        try {
          const { ok, data } = await getProgress(controller.signal)
          if (!ok || ignore) return
          if (typeof data.favour === 'number') setFavour(data.favour)
          if (data.chapterProgress) {
            setChapterProgressMap(data.chapterProgress)
            saveProgress({ chapterProgress: data.chapterProgress })
          }
          if (data.ending) {
            setEnding(data.ending)
            setEndingRevealed(true)
            setPortrait(endingPortraits[data.ending.id] || neutralPortrait)
            // The story had already ended (e.g. the page was reloaded): make sure its reward is shown
            const endingId = data.ending.id
            const firstTime = saveReward(endingId)
            setRewards((current) => (current.includes(endingId) ? current : [...current, endingId]))
            if (firstTime) setNewRewards((recent) => [...recent, endingId])
          }
          const unlocked = cleanChapterList(data.unlockedChapters)
          if (unlocked) {
            const skipped = cleanChapterList(data.skippedChapters) || []
            setUnlockedChapters(unlocked)
            setSkippedChapters(skipped)
            if (!unlocked.includes(readProgress().chapterIndex)) {
              const furthest = Math.max(0, ...unlocked)
              const nextId = readStored(activeChatKey(chapters[furthest].id)) || DEFAULT_CHAT_ID
              const saved = chatStateFor(chapters[furthest].id, nextId)
              setChapterIndex(furthest)
              setChatId(nextId)
              setMessages(saved.messages)
              setSpeech(saved.speech)
              saveProgress({ chapterIndex: furthest })
            }
            saveProgress({ unlockedChapters: unlocked, skippedChapters: skipped, favour: data.favour })
          }
        } catch {
          // Keep cached values until server is reachable
        } finally {
          clearTimeout(timeoutId)
        }
      }

      loadProgressFromServer()
      return () => {
        ignore = true
        clearTimeout(timeoutId)
        controller.abort()
      }
      // Progress is shared by every chat, so it only needs loading once
    }, [])


  useEffect(
    () => () => {
      transitionTimers.current.forEach(clearTimeout)
      clearTimeout(endingTimer.current)
      clearTimeout(annalsToastTimer.current)
    },
    [],
  )

    useEffect(() => {
      let ignore = false
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), INITIAL_LOAD_TIMEOUT_MS)

      /**
       * Load the current chapter's opening line and suggested replies.
       *
       * @returns {Promise<void>}
       */
      async function loadSuggestions() {
        try {
          const { ok, data } = await getSuggestions(chapter.id, controller.signal)
          if (!ok || ignore) return
          if (Array.isArray(data.suggestions)) setSuggestions(data.suggestions)

          if (data.openingLine) {
            setIntroText(data.openingLine)
            setMessages((current) =>
              current.every((message) => message.speaker === 'Augustus')
                ? [{ speaker: 'Augustus', text: data.openingLine }]
                : current,
            )
            setSpeech((current) => (current === initialMessages[0].text ? data.openingLine : current))
          }
        } catch {
          // No suggestions if server isn't reachable
        } finally {
          clearTimeout(timeoutId)
        }
      }

      loadSuggestions()
      return () => {
        ignore = true
        clearTimeout(timeoutId)
        controller.abort()
      }
    }, [chapter.id])


    /**
     * Refresh the saved-conversation list for a chapter.
     *
     * @param {string} [targetChapterId=chapter.id] Chapter identifier.
     * @param {AbortSignal} [signal] Optional fetch cancellation signal.
     * @returns {Promise<object[]>} Saved chat metadata.
     */
    async function refreshSavedChats(targetChapterId = chapter.id, signal) {
      try {
        const { ok, data } = await listChats(targetChapterId, signal)
        if (!ok) return []
        const list = Array.isArray(data.chats) ? data.chats : []
        setSavedChats(list)
        return list
      } catch {
        return []
      }
    }

    useEffect(() => {
      let ignore = false
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), INITIAL_LOAD_TIMEOUT_MS)

      /**
       * Load the active chapter chat and update browser cache.
       *
       * @returns {Promise<void>}
       */
      async function loadChapterState() {
        writeStored(activeChatKey(chapter.id), chatId)

        const list = await refreshSavedChats(chapter.id, controller.signal)
        if (ignore) return

        const isSaved = list.some((item) => item.chatId === chatId)
        if (!isSaved && chatId !== DEFAULT_CHAT_ID) return

        try {
          const { ok, data } = await getChat(chapter.id, chatId, controller.signal)
          if (!ok || ignore) return

          if (Array.isArray(data.messages) && data.messages.length > 0) {
            setMessages(data.messages)
            const lastAugustus = [...data.messages].reverse().find((m) => m.speaker === 'Augustus')
            if (lastAugustus?.text) {
              setSpeech(lastAugustus.text)
            }
          }
          writeCachedChat(chapter.id, chatId, {
            favour: typeof data.favour === 'number' ? data.favour : STARTING_FAVOUR,
            messages: Array.isArray(data.messages) ? data.messages : initialMessages,
          })
        } catch {
          // Stay on cached or default state if server isn't reachable yet
        } finally {
          clearTimeout(timeoutId)
        }
      }

      loadChapterState()

      return () => {
        ignore = true
        clearTimeout(timeoutId)
        controller.abort()
      }
    }, [chapter.id, chatId])


    /**
     * Submit a user message to the backend and apply the returned conversation state.
     *
     * @param {string} text Message text to send.
     * @returns {Promise<void>}
     */
    async function submitMessage(text) {
    if (!text || sending || ending) return
    // Where this question was asked, in case the player moves to another chat before the answer
    const sentChapterId = chapter.id
    const sentChatId = chatId
    /**
     * Check whether the request still belongs to the currently displayed chat.
     *
     * @returns {boolean} True when the active chat matches the request.
     */
    const isStillOpen = () =>
      activeChatRef.current.chapterId === sentChapterId && activeChatRef.current.chatId === sentChatId
    setSending(true)
    setSendingFrom({ chapterId: sentChapterId, chatId: sentChatId })
    setErrorMessage('')
    setFailedMessage('')
    setInputError(false)
    announce('Question sent. Waiting for Augustus to reply.')

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

    try {
      const { ok, status, data } = await sendMessage(
        { chapterId: sentChapterId, chatId: sentChatId, message: text },
        controller.signal,
      )

      if (!ok) {
        if (data?.ending) {
          setEnding(data.ending)
          revealEnding(data.ending)
          return
        }
        const error = new Error(data?.error || `Request failed with status ${status}`)
        error.status = status
        throw error
      }

      const nextMessages = Array.isArray(data.chat?.messages)
        ? data.chat.messages
        : [
            ...messages,
            { speaker: 'You', text },
            {
              speaker: 'Augustus',
              text: data.speech,
              source: data.source || '',
              quote: Boolean(data.quote),
              note: data.note || '',
            },
          ]
      const nextFavour =
        typeof data.favour === 'number'
          ? data.favour
          : typeof data.chat?.favour === 'number'
            ? data.chat.favour
            : favour
      const delta = typeof data.favourChange === 'number' ? data.favourChange : 0
      const stillOpen = isStillOpen()

      // Favour and progress belong to the whole story, so they update wherever the player is now
      setFavour(nextFavour)
      // Clear the box only if it still holds the question just sent, not a new one typed while waiting
      setReply((current) => (current.trim() === text.trim() ? '' : current))

      // The answer itself only goes on screen if its chat is still the one being shown;
      // otherwise it's saved and appears when the player goes back to that chat
      if (stillOpen) {
        setMessages(nextMessages)
        setSpeech(data.speech)
        setFavourChange(delta === 0 ? null : delta)
        announce(
          `Augustus says: ${data.speech}` +
            (delta === 0 ? '' : ` Favour ${delta > 0 ? 'up' : 'down'} ${Math.abs(delta)}%, now ${nextFavour}%.`),
        )
        if (delta > 0) {
          setPortrait(pickPortrait(pleasedPortraits, portrait))
          playFavourUp()
        } else if (delta < 0) {
          setPortrait(pickPortrait(displeasedPortraits, portrait))
          playFavourDown()
        } else {
          setPortrait(neutralPortrait)
        }
      }

      writeCachedChat(sentChapterId, sentChatId, {
        favour: nextFavour,
        messages: nextMessages,
      })
      if (activeChatRef.current.chapterId === sentChapterId) {
        refreshSavedChats(sentChapterId).catch(() => {})
      }

      const unlocked = cleanChapterList(data.unlockedChapters) || unlockedChapters
      const skipped = cleanChapterList(data.skippedChapters) || skippedChapters
      const progressMap = data.chapterProgress || chapterProgressMap
      setUnlockedChapters(unlocked)
      setSkippedChapters(skipped)
      setChapterProgressMap(progressMap)

      // Let the player know if this question revealed something new in the Annals
      const askedNow = new Set([
        ...allAskedTopics,
        ...Object.values(progressMap).flatMap((record) => record?.askedTopics || []),
        data.topicId,
      ])
      const revealed = unlockedEntryIds(askedNow).filter((id) => !unlockedAnnalsIds.includes(id))
      if (revealed.length > 0 && !data.ending) {
        clearTimeout(annalsToastTimer.current)
        setAnnalsToast({
          titles: revealed.map((id) => annalsEntries.find((entry) => entry.id === id).title),
        })
        annalsToastTimer.current = setTimeout(() => setAnnalsToast(null), ANNALS_TOAST_LENGTH)
        // Just after the favour sound, so the two don't blur together
        setTimeout(playCoin, 450)
      }
      saveProgress({
        favour: nextFavour,
        unlockedChapters: unlocked,
        skippedChapters: skipped,
        chapterProgress: progressMap,
      })

      if (data.ending) {
        setEnding(data.ending)
        // The story ended in a chat the player has left: show the ending straight away
        if (!stillOpen) revealEnding(data.ending)
      }
    } catch (err) {
      const stillOpen = isStillOpen()
      // The server turned the message itself down (e.g. too long): say why, and mark the box (R-ACC-20)
      const rejected = err?.status === 400
      const messageText =
        err?.name === 'AbortError'
          ? 'Request timed out: your message could not be completed in time.'
          : err?.status === 429
            ? 'Too many messages have been sent from this network. Please wait a minute, then try again.'
            : rejected
              ? `Your message was not accepted: ${err.message} Please change it and send again.`
              : 'Could not send your message due to a connection or server error.'
      // Retry sends to the chat on screen, so it's only offered when that's where the question was asked.
      // A rejected message would just be rejected again, so it gets no Retry.
      setErrorMessage(stillOpen ? messageText : `${messageText} (It was asked in another conversation.)`)
      setFailedMessage(stillOpen && !rejected ? text : '')
      setInputError(stillOpen && rejected)
      if (stillOpen) {
        setFavourChange(null)
        setPortrait(neutralPortrait)
      }
    } finally {
      clearTimeout(timeoutId)
      setSending(false)
      setSendingFrom(null)
    }
  }

  /**
   * Reveal the ending screen and apply its portrait and speech.
   *
   * @param {object|null} [endingToShow=ending] Ending data to display.
   * @returns {void}
   */
  /**
   * Add an ending's reward to the top bar (once), and keep it for future visits.
   *
   * @param {string} endingId The ending reached.
   * @returns {void}
   */
  function earnReward(endingId) {
    if (!endingId) return
    const firstTime = saveReward(endingId)
    setRewards((current) => (current.includes(endingId) ? current : [...current, endingId]))
    if (firstTime) setNewRewards((recent) => (recent.includes(endingId) ? recent : [...recent, endingId]))
  }

  function revealEnding(endingToShow = ending) {
    if (!endingToShow) return
    clearTimeout(endingTimer.current)
    endingTimer.current = null
    setEndingRevealed(true)
    setEndingScreenOpen(true)
    setSpeech(endingToShow.speech)
    playEnding(endingToShow.id)
    earnReward(endingToShow.id)
    setPortrait(endingPortraits[endingToShow.id] || neutralPortrait)
  }

  /**
   * Schedule automatic ending-screen reveal after Augustus finishes speaking.
   *
   * @returns {void}
   */
  function handleSpeechTyped() {
    if (!endingPending || endingTimer.current) return
    endingTimer.current = setTimeout(() => revealEnding(), ENDING_SCREEN_DELAY)
  }

  /**
   * Submit a selected suggested reply.
   *
   * @param {string} text Suggested reply text.
   * @returns {void}
   */
  function chooseReply(text) {
    submitMessage(text)
  }


  /**
   * Reset the active chapter view to a fresh introductory conversation.
   *
   * @returns {void}
   */
  function resetActiveViewToIntro() {
    const freshChatId = createNewChatId()
    const freshMessages = [{ speaker: 'Augustus', text: introText }]

    setChatId(freshChatId)
    writeStored(activeChatKey(chapter.id), freshChatId)
    setMessages(freshMessages)
    setSpeech(introText)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setReply('')
  }

  /**
   * Confirm and delete one saved conversation.
   *
   * @param {string} targetChatId Conversation identifier.
   * @param {Event} [event] Optional triggering event.
   * @returns {Promise<void>}
   */
  async function deleteConversation(targetChatId, event) {
    if (event) event.stopPropagation()
    if (sending || !targetChatId) return
    // Ask first, so a chat isn't lost to a mis-click (R-UI-11)
    const title = savedChats.find((item) => item.chatId === targetChatId)?.title || 'this conversation'
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return

    try {
      const { ok } = await deleteChat(chapter.id, targetChatId)
      if (!ok) throw new Error('Delete failed')
    } catch {
      setSpeech('Could not delete that conversation because the server could not be reached.')
      return
    }

    removeCachedChat(chapter.id, targetChatId)
    const remaining = savedChats.filter((item) => item.chatId !== targetChatId)
    setSavedChats(remaining)

    if (targetChatId === chatId) {
      if (remaining.length > 0) {
        const nextChat = remaining[0]
        setChatId(nextChat.chatId)
        writeStored(activeChatKey(chapter.id), nextChat.chatId)
      } else {
        resetActiveViewToIntro()
      }
    }
  }

  /**
   * Confirm and delete every saved conversation in the current chapter.
   *
   * @returns {Promise<void>}
   */
  async function deleteAllConversations() {
    if (sending || savedChats.length === 0) return
    const confirmed = window.confirm(
      `Delete all ${savedChats.length} saved conversations in ${chapter.title}? This cannot be undone.`,
    )
    if (!confirmed) return

    try {
      const { ok } = await deleteAllChats(chapter.id)
      if (!ok) throw new Error('Delete all failed')
    } catch {
      setSpeech('Could not delete conversations because the server could not be reached.')
      return
    }

    try {
      savedChats.forEach((item) => removeCachedChat(chapter.id, item.chatId))
      removeCachedChat(chapter.id, chatId)
    } catch {
      // Ignore storage errors
    }

    setSavedChats([])
    resetActiveViewToIntro()
  }

  /**
   * Start a fresh chat while retaining chapter and player progress.
   *
   * @returns {void}
   */
  function startNewConversation() {
    if (ending) return
    const nextChatId = createNewChatId()
    const freshMessages = [{ speaker: 'Augustus', text: introText }]

    setChatId(nextChatId)
    writeStored(activeChatKey(chapter.id), nextChatId)
    setMessages(freshMessages)
    setSpeech(introText)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setErrorMessage('')
    setReply('')
  }

  /**
   * Open a selected saved conversation.
   *
   * @param {string} targetChatId Conversation identifier.
   * @returns {Promise<void>}
   */
  async function openConversation(targetChatId) {
    if (targetChatId === chatId) return
    setChatId(targetChatId)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setErrorMessage('')
    setReply('')

    const local = readCachedChat(chapter.id, targetChatId)
    if (local && Array.isArray(local.messages) && local.messages.length > 0) {
      setMessages(local.messages)
      const lastAugustus = [...local.messages].reverse().find((m) => m.speaker === 'Augustus')
      if (lastAugustus?.text) setSpeech(lastAugustus.text)
    }
  }

    /**
     * Animate and switch to an unlocked chapter.
     *
     * @param {number} index Chapter array index.
     * @returns {void}
     */
    function goToChapter(index) {
      if (transition || index === chapterIndex) return
      if (!unlockedChapters.includes(index)) return
      transitionTimers.current.forEach(clearTimeout)
      transitionTimers.current = []
      const target = chapters[index]
      const targetChatId = readStored(activeChatKey(target.id)) || DEFAULT_CHAT_ID
      saveProgress({ chapterIndex: index })
      setTransition(target)
      playChapter()

      transitionTimers.current = [
        setTimeout(() => {
          const saved = chatStateFor(target.id, targetChatId)
          setChapterIndex(index)
          setChatId(targetChatId)
          setSuggestions([])
          setMessages(saved.messages)
          setSpeech(saved.speech)
          setFavourChange(null)
          setPortrait(neutralPortrait)
          setReply('')
        }, TRANSITION_SWAP_AT),
        setTimeout(() => setTransition(null), TRANSITION_LENGTH),
      ]
    }


  /**
   * Navigate to the chapter selected by the continue control.
   *
   * @returns {void}
   */
  function continueToNextChapter() {
    if (!continueChapter) return
    goToChapter(continueIndex)
  }

  /**
   * Confirm and reset all chats, favour, progress, and viewed Annals state.
   *
   * @returns {Promise<void>}
   */
  /**
   * Clear my data (R-SEC-13, R-SEC-14): delete this player's chats and progress on the server and
   * everything the game saved in this browser, then reload, so the next person to use a shared
   * computer can't see what was asked and starts with the tutorial.
   * Unlike Restart, this also removes ending rewards and settings.
   *
   * @returns {Promise<void>}
   */
  async function clearMyData() {
    if (sending) return
    const confirmed = window.confirm(
      'Clear all your data?\n\n' +
        'Use this when you have finished on a shared computer, such as at school. Your chats, ' +
        'progress, ending rewards and settings will be deleted, so the next person starts fresh.\n\n' +
        'To just play again and keep your rewards, use Restart instead.\n\n' +
        'This cannot be undone.',
    )
    if (!confirmed) return

    let serverCleared
    try {
      const { ok } = await resetProgress()
      serverCleared = ok
    } catch {
      serverCleared = false
    }
    // This browser is cleared either way: that's what protects the next person at this computer
    clearEverything()
    if (!serverCleared) {
      window.alert(
        'Your chats were removed from this device, but the game server could not be reached to delete its copy. Please tell a member of staff.',
      )
    }
    window.location.reload()
  }

  async function restartChat() {
    if (sending) return
    if (
      !window.confirm(
        'Restart the story? Your chats, favour and chapter progress will be reset. ' +
          'Your ending rewards are kept.',
      )
    )
      return

    try {
      const { ok, status } = await resetProgress()
      if (!ok) throw new Error(`Request failed with status ${status}`)
    } catch {
      setSpeech('The courier from the Forum could not be reached, so the story was not restarted.')
      return
    }

    clearSavedGame()

    setChapterIndex(0)
    setChatId(DEFAULT_CHAT_ID)
    setUnlockedChapters([0])
    setSkippedChapters([])
    setChapterProgressMap({})
    setAnnalsSeen([])
    clearTimeout(annalsToastTimer.current)
    setAnnalsToast(null)
    setSavedChats([])
    setEnding(null)
    setEndingScreenOpen(false)
    setEndingRevealed(false)
    clearTimeout(endingTimer.current)
    endingTimer.current = null
    // Already in Chapter I: keep its questions and opening line (they won't be reloaded)
    const openingLine = chapterIndex === 0 ? introText : initialMessages[0].text
    if (chapterIndex !== 0) setSuggestions([])
    setMessages([{ speaker: 'Augustus', text: openingLine }])
    setFavour(STARTING_FAVOUR)
    setSpeech(openingLine)
    setFavourChange(null)
    setPortrait(neutralPortrait)
    setReply('')
  }

  /**
   * Submit text entered in the custom reply form.
   *
   * @param {SubmitEvent} event Form submission event.
   * @returns {void}
   */
  function sendCustomReply(event) {
    event.preventDefault()
    const text = reply.trim()
    if (!text) return
    submitMessage(text)
  }

  /**
   * Open Annals state and mark currently unlocked entries as seen.
   *
   * @returns {void}
   */
  function openAnnals() {
    clearTimeout(annalsToastTimer.current)
    setAnnalsToast(null)
    setAnnalsNewIds(newAnnalsIds)
    setAnnalsSeen(unlockedAnnalsIds)
    writeStored(ANNALS_SEEN_KEY, unlockedAnnalsIds)
  }

  /**
   * Persist tutorial completion and hide the tutorial.
   *
   * @returns {void}
   */
  function closeTutorial() {
    writeStored(TUTORIAL_KEY, true)
    setTutorialOpen(false)
  }

  /**
   * Retry the most recent message that failed to send.
   *
   * @returns {void}
   */
  function retryLastMessage() {
    if (!failedMessage || sending) return
    submitMessage(failedMessage)
  }


  return (
    <div className="game-screen">
      {/* While the ending covers the page, everything behind it is inert: Tab and screen readers
          stay on the ending instead of reaching hidden buttons (R-ACC-07, R-ACC-08) */}
      <div className="game-backdrop" inert={Boolean(ending && endingScreenOpen)}>
      <TopBar
        rewards={rewards}
        newRewards={newRewards}
        chaptersOpen={chaptersOpen}
        chatLogOpen={chatLogOpen}
        onToggleChapters={() => setChaptersOpen((open) => !open)}
        onToggleChatLog={() => setChatLogOpen((open) => !open)}
        annalsUnlockedCount={unlockedAnnalsIds.length}
        annalsTotal={annalsEntries.length}
        annalsNewCount={newAnnalsIds.length}
        onOpenAnnals={openAnnals}
        soundOn={soundOn}
        onToggleSound={() => {
          setMuted(soundOn)
          setSoundOn(!soundOn)
        }}
        onOpenTutorial={() => setTutorialOpen(true)}
        onNewChat={startNewConversation}
        newChatDisabled={Boolean(ending)}
        onRestart={restartChat}
        restartDisabled={sending}
      />

      <div
        className={`game-layout${chaptersOpen ? '' : ' chapters-collapsed'}${chatLogOpen ? '' : ' chat-collapsed'}`}
      >
        <ChapterPanel
          open={chaptersOpen}
          onToggle={() => setChaptersOpen((open) => !open)}
          chapter={chapter}
          chapterIndex={chapterIndex}
          unlockedChapters={unlockedChapters}
          skippedChapters={skippedChapters}
          furthestChapterIndex={furthestChapterIndex}
          progressCount={progressCount}
          chapterLength={chapterLength}
          chapterProgress={chapterProgress}
          chapterComplete={chapterComplete}
          isFinalChapter={isFinalChapter}
          transition={transition}
          onGoToChapter={goToChapter}
        />

        <main id="conversation" className="conversation">
          <div className="story-heading">
            <div>
              <p className="eyebrow">
                CHAPTER {chapter.numeral} <span aria-hidden="true">·</span> {chapter.title.toUpperCase()}
              </p>
              <h1>{chapter.tagline}</h1>
            </div>
            <span className="day-marker inscription">ROMA · {STORY_YEAR}</span>
          </div>

          <div className="scene-row">
            <section className="scene-card" aria-label={chapter.sceneDescription}>
              <img key={chapter.background} className="scene-background" src={chapter.background} alt="" />
              <img className="scene-portrait" src={portrait.src} alt={portrait.alt} />
              <span className="scene-label">{chapter.location}</span>
            </section>

            <FavourPanel
              favour={favour}
              favourChange={favourChange}
              currentRank={currentRank}
              nextRank={nextRank}
            />
          </div>

          {/* Not a live region itself: the letter-by-letter typing confuses screen readers, so the
              reply is read out once by the announcer at the end of the page instead */}
          <section className="speech-card" aria-label="Augustus' latest words">
            <div className="speaker-seal" aria-hidden="true">A</div>
            <div className="speech-body">
              <div className="speech-header">
                <p className="eyebrow">AUGUSTUS</p>
                <p
                  className={`favour-feedback ${
                    favourChange === null ? 'is-empty' : favourChange > 0 ? 'is-positive' : 'is-negative'
                  }`}
                  aria-hidden={favourChange === null}
                >
                  Favour {favourChange === null ? '0' : `${favourChange > 0 ? '+' : ''}${favourChange}`}%
                </p>
              </div>
              <TypewriterText
                key={`${messages.length}:${speech}`}
                className="speech-text"
                text={speech}
                onDone={handleSpeechTyped}
                onLetter={playVoiceBlip}
              />
            </div>
          </section>

          {endingPending ? (
            <section className="reply-section story-ended" aria-label="Augustus has finished speaking">
              <p className="eyebrow">AUGUSTUS FALLS SILENT…</p>
              <div className="story-ended-actions">
                <button type="button" className="chapter-continue" onClick={() => revealEnding()}>
                  Continue <span aria-hidden="true">›</span>
                </button>
              </div>
            </section>
          ) : ending ? (
            <section className="reply-section story-ended" aria-label="The story has ended">
              <p className="eyebrow">THE STORY HAS ENDED</p>
              <p className="story-ended-title">{ending.title}</p>
              <div className="story-ended-actions">
                <button type="button" className="chapter-continue" onClick={() => revealEnding()}>
                  See the ending
                </button>
                <button type="button" className="panel-toggle" onClick={restartChat}>
                  <span aria-hidden="true">↺</span> Begin again
                </button>
              </div>
            </section>
          ) : (
            <section
              className={sendingHere ? 'reply-section is-sending' : 'reply-section'}
              data-tour="reply"
              aria-label="Your reply"
            >
              {errorMessage && (
                <div className="error-banner" role="alert">
                  <span id="reply-error">{errorMessage}</span>
                  <div className="error-actions">
                    {failedMessage && (
                      <button
                        type="button"
                        className="error-retry"
                        onClick={retryLastMessage}
                        disabled={sending}
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      className="error-dismiss"
                      aria-label="Dismiss error"
                      onClick={() => {
                        setErrorMessage('')
                        setFailedMessage('')
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              )}


              {chapterComplete && !isFinalChapter && (
                <div
                  className={`chapter-complete-banner${nextChapterLocked || nextChapterSkipped ? ' is-blocked' : ''}`}
                >
                  <p>
                    <strong>Chapter {chapter.numeral} complete.</strong>{' '}
                    {!nextChapter
                      ? 'Your story with Augustus is complete.'
                      : nextChapterSkipped
                        ? `Augustus will not open his home to you, so Chapter ${nextChapter.numeral} is closed. Your story continues in Chapter ${continueChapter?.numeral}.`
                        : nextChapterLocked
                          ? `Chapter ${nextChapter.numeral} needs ${nextChapter.minFavour}% favour and you have ${favour}%. Win Augustus over, here or in an earlier chapter.`
                          : `You stand as a ${currentRank.name}. Keep talking, or move on when ready.`}
                  </p>
                  {continueChapter && (
                    <button
                      type="button"
                      className="chapter-continue"
                      onClick={continueToNextChapter}
                      disabled={Boolean(transition)}
                    >
                      {chatStateFor(
                        continueChapter.id,
                        readStored(activeChatKey(continueChapter.id)) || DEFAULT_CHAT_ID,
                      ).messages.some((message) => message.speaker === 'You')
                        ? 'Return to'
                        : 'Continue to'}{' '}
                      Chapter {continueChapter.numeral} <span aria-hidden="true">↗</span>
                    </button>
                  )}
                </div>
              )}
              <div className="reply-heading">
                <p className="eyebrow">WHAT WILL YOU SAY?</p>
                {/* A short reminder of how to play, always on screen (R-UI-05) */}
                <p className="reply-hint" id="reply-hint">
                  Pick a question{shortcutsOn ? ' (or press 1 or 2)' : ''} or type your own. Each
                  answer can raise or lower his favour.
                  Do not include personal or sensitive information. Conversations are saved.
                  {shortcutsOn && (
                    <span className="sr-only">
                      {' '}Screen reader users: the 1 and 2 keys work in focus mode (NVDA+Space or
                      VoiceOver keys off), or Tab to a question and press Enter.
                    </span>
                  )}
                </p>
                {/* Single-key shortcuts can be switched off (WCAG 2.1.4), e.g. for speech input */}
                <button
                  type="button"
                  className="shortcut-toggle"
                  aria-pressed={shortcutsOn}
                  onClick={() => {
                    setShortcutsOn(!shortcutsOn)
                    writeStored(SHORTCUTS_OFF_KEY, shortcutsOn)
                  }}
                >
                  1/2 keys: {shortcutsOn ? 'on' : 'off'}
                </button>
              </div>
              <form className="custom-reply" onSubmit={sendCustomReply}>
                <label className="sr-only" htmlFor="custom-reply-input">Ask Augustus anything</label>
                <input
                  id="custom-reply-input"
                  type="text"
                  maxLength={2000}
                  placeholder="Ask Augustus anything…"
                  // A rejected message is marked invalid, with the reason read out alongside it (R-ACC-20)
                  aria-invalid={inputError || undefined}
                  aria-describedby={inputError && errorMessage ? 'reply-error reply-hint' : 'reply-hint'}
                  value={reply}
                  onChange={(event) => {
                    setReply(event.target.value)
                    setInputError(false)
                  }}
                />
                <button type="submit" disabled={!reply.trim() || sending}>
                  {sendingHere ? 'Sending…' : sending ? 'Waiting…' : <>Send <span aria-hidden="true">↗</span></>}
                </button>
              </form>
              <div className="suggested-replies" data-shortcuts={shortcutsOn ? 'on' : 'off'}>
                {shownReplies.map(({ text, asked }, index) => (
                  <button
                    key={text}
                    type="button"
                    className={asked ? 'is-asked' : undefined}
                    disabled={sending}
                    onClick={() => chooseReply(text)}
                    aria-keyshortcuts={shortcutsOn ? String(index + 1) : undefined}
                  >
                    <span className="reply-key" aria-hidden="true">{index + 1}</span>
                    <span className="reply-text">{text}</span>
                    {asked && <span className="reply-asked">✓ Asked</span>}
                    <span className="reply-arrow" aria-hidden="true">↗</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </main>

        <ChatLogPanel
          open={chatLogOpen}
          onToggle={() => setChatLogOpen((open) => !open)}
          chatsListOpen={chatsListOpen}
          onToggleChatsList={() => setChatsListOpen((open) => !open)}
          savedChats={savedChats}
          chatId={chatId}
          sending={sending}
          newChatDisabled={Boolean(ending)}
          onDeleteAll={deleteAllConversations}
          onNewChat={startNewConversation}
          onOpenChat={openConversation}
          onDeleteChat={deleteConversation}
          chatExchanges={chatExchanges}
          historyRef={chatHistoryRef}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onOpenAdmin={() => setAdminOpen(true)}
          onClearData={clearMyData}
        />
      </div>
      </div>

      {/* Screen reader announcements (see announce). Outside the page content so it's still read
          while the ending screen makes the rest of the page inert. */}
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {ending && endingScreenOpen && (
        <EndingScreen
          ending={ending}
          chapter={chapter}
          favour={favour}
          rankName={currentRank.name}
          firstTime={newRewards.includes(ending.id)}
          onLookBack={() => setEndingScreenOpen(false)}
          onRestart={restartChat}
        />
      )}

      {transition && <ChapterTransition chapter={transition} />}
      {tutorialOpen && <Tutorial onClose={closeTutorial} />}
      <AnnalsToast
        toast={annalsToast}
        onRead={openAnnals}
        onDismiss={() => {
          clearTimeout(annalsToastTimer.current)
          setAnnalsToast(null)
        }}
      />

      {annalsNewIds && (
        <Annals
          askedTopics={allAskedTopics}
          newEntryIds={annalsNewIds}
          onClose={() => setAnnalsNewIds(null)}
        />
      )}

      {privacyOpen && (
        <PrivacyNotice
          onClose={() => setPrivacyOpen(false)}
        />
      )}

      {adminOpen && (
        <AdminPage
          onClose={() => setAdminOpen(false)}
        />
      )}
    </div>
  )
}

export default App
