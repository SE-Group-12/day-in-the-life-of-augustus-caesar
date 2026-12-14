import crypto from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { ADMIN_PASSWORD } from '../config.js';

// Access to the staff page (R-SEC-10). The password is set as ADMIN_PASSWORD in the server's .env
// file and sent by the page as "Authorization: Bearer <password>". If no password is set, the
// staff routes are switched off entirely.

/**
 * Compares two strings in constant time, so the time taken doesn't hint at how much matched.
 *
 * @param {string} given - The password sent with the request.
 * @param {string} expected - The configured password.
 * @returns {boolean} True when they match.
 */
const samePassword = (given, expected) => {
  const hash = (value) => crypto.createHash('sha256').update(String(value)).digest();
  return crypto.timingSafeEqual(hash(given), hash(expected));
};

/**
 * Slows down password guessing: 10 wrong attempts per IP address every 15 minutes.
 * Correct logins don't count.
 *
 * @type {import('express').RequestHandler}
 */
export const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  identifier: 'admin',
  message: {
    success: false,
    error: 'Too many incorrect passwords. Please try again later.',
  },
});

/**
 * Lets a request through only with the correct staff password.
 *
 * @param {import('express').Request} req - The incoming request.
 * @param {import('express').Response} res - The outgoing response.
 * @param {import('express').NextFunction} next - The next middleware function.
 * @returns {void}
 */
export const requireAdmin = (req, res, next) => {
  if (!ADMIN_PASSWORD) {
    res.status(404).json({ success: false, error: 'The staff page is not set up on this server.' });
    return;
  }

  const header = req.get('Authorization') || '';
  const given = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';

  if (!given || !samePassword(given, ADMIN_PASSWORD)) {
    res.status(401).json({ success: false, error: 'Incorrect staff password.' });
    return;
  }

  next();
};
