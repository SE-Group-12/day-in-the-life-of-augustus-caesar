import { rateLimit } from 'express-rate-limit';

/**
 * Rate limiter for API requests.
 *
 * Limits each client to 100 requests within a 15-minute window.
 * Standard rate-limit headers are included in responses.
 *
 * @type {import('express').RequestHandler}
 */
export const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        success: false,
        error: 'Too many requests. Please try again later.',
    },
});
