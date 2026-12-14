// Every request the page makes to the game's server, in one place.
// Each function returns { ok, status, data }: `ok` is false when the server answered with an
// error (data then holds its message). Network failures and timeouts throw, as fetch does.

import { getVisitorId } from '../utils/storage'

export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:3001'

// How long to wait for the server (ms)
export const REQUEST_TIMEOUT_MS = 4500
export const INITIAL_LOAD_TIMEOUT_MS = 2500

/**
 * Send a request to the server and read its JSON reply.
 *
 * @param {string} path Path under the server, e.g. "/api/progress".
 * @param {{method?: string, body?: object, signal?: AbortSignal, password?: string}} [options]
 *   Request options. password is the staff password, for the staff page's requests.
 * @returns {Promise<{ok: boolean, status: number, data: *}>} The server's reply.
 */
async function request(path, { method = 'GET', body, signal, password } = {}) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (password) headers.Authorization = `Bearer ${password}`
  // Which browser's story this is about (the staff page works on every visitor's, so sends none)
  else headers['X-Visitor-Id'] = getVisitorId()
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    signal,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  return { ok: res.ok, status: res.status, data }
}

/** The player's favour, open chapters, progress and ending. */
export const getProgress = (signal) => request('/api/progress', { signal })

/** Restart the story: deletes every chat and all progress. */
export const resetProgress = () => request('/api/progress', { method: 'DELETE' })

/** A chapter's opening line and suggested questions. */
export const getSuggestions = (chapterId, signal) =>
  request(`/api/dialogue/${chapterId}/suggestions`, { signal })

/** The saved chats in a chapter. */
export const listChats = (chapterId, signal) => request(`/api/chats/${chapterId}`, { signal })

/** One saved chat. */
export const getChat = (chapterId, chatId, signal) => request(`/api/chats/${chapterId}/${chatId}`, { signal })

/** Delete one saved chat (progress is kept). */
export const deleteChat = (chapterId, chatId) => request(`/api/chats/${chapterId}/${chatId}`, { method: 'DELETE' })

/** Delete every saved chat in a chapter (progress is kept). */
export const deleteAllChats = (chapterId) => request(`/api/chats/${chapterId}`, { method: 'DELETE' })

/** Ask Augustus a question. */
export const sendMessage = ({ chapterId, chatId, message }, signal) =>
  request('/api/chat', { method: 'POST', body: { chapterId, chatId, message }, signal })

// ---------- Staff page (R-SEC-10): every request carries the staff password ----------

/** Check a staff password. */
export const adminCheck = (password) => request('/api/admin/check', { password })

/** Every saved conversation, in every chapter. */
export const adminListChats = (password) => request('/api/admin/chats', { password })

// Each conversation belongs to a visitor (an anonymous id from the list above)

/** One saved conversation. */
export const adminGetChat = (password, { visitor, chapterId, chatId }) =>
  request(`/api/admin/chats/${visitor}/${chapterId}/${chatId}`, { password })

/** Delete a whole conversation. */
export const adminDeleteChat = (password, { visitor, chapterId, chatId }) =>
  request(`/api/admin/chats/${visitor}/${chapterId}/${chatId}`, { method: 'DELETE', password })

/** Delete one of the player's messages (by its position) and Augustus' answer to it. */
export const adminDeleteMessage = (password, { visitor, chapterId, chatId }, index) =>
  request(`/api/admin/chats/${visitor}/${chapterId}/${chatId}/messages/${index}`, {
    method: 'DELETE',
    password,
  })
