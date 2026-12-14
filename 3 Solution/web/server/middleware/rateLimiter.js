import { rateLimit } from 'express-rate-limit';

// Limits are counted per IP address. Several visitors can share one (a school or museum network),
// and one play-through makes around 80 requests, so the limits are set well above what real
// players need while still stopping a script from flooding the server. Both can be changed in .env.

/**
 * Reads a whole-number setting from the environment, or uses the default.
 *
 * @param {string} name - The environment variable's name.
 * @param {number} fallback - The value to use when it is missing or invalid.
 * @returns {number} The setting.
 */
const readLimit = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
};

const tooManyRequests = {
  success: false,
  error: 'Too many requests. Please try again later.',
};

/**
 * Rate limiter for every API request.
 *
 * Allows each IP address API_RATE_LIMIT requests (default 1000) within a 15-minute window.
 * Standard rate-limit headers are included in responses.
 *
 * @type {import('express').RequestHandler}
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: readLimit('API_RATE_LIMIT', 1000),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: tooManyRequests,
});

/**
 * Rate limiter for questions sent to Augustus (POST /api/chat), the only request that writes
 * to disk on every call.
 *
 * Allows each IP address CHAT_RATE_LIMIT messages (default 60) per minute: far more than anyone
 * can type, but it stops a script sending thousands.
 *
 * @type {import('express').RequestHandler}
 */
export const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: readLimit('CHAT_RATE_LIMIT', 60),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  identifier: 'chat',
  message: tooManyRequests,
});
