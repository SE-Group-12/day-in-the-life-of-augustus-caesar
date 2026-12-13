import helmet from 'helmet';
import cors from 'cors';

/**
 * List of frontend origins permitted to make cross-origin requests.
 *
 * Update these values if the frontend is hosted on a different
 * address or port.
 *
 * @type {string[]}
 */
const allowedOrigins = (
  process.env.FRONTEND_ORIGINS ||
  'http://localhost:5173,http://127.0.0.1:5173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/**
 * Configuration options for Cross-Origin Resource Sharing (CORS).
 *
 * Requests without an Origin header are permitted to support
 * tools such as server-side scripts and API clients.
 *
 * @type {import('cors').CorsOptions}
 */
const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    const error = new Error('Origin not permitted by CORS');
    error.status = 403;
    return callback(error);
  },

  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  // Authorization carries the staff page's password (see adminAuth.js);
  // X-Visitor-Id says which browser's story a request is about (see utils/visitor.js)
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Visitor-Id'],
  credentials: false,
};

/**
 * Helmet middleware that applies HTTP security headers
 * to incoming responses.
 *
 * @type {import('express').RequestHandler}
 */
export const securityHeaders = helmet();

/**
 * CORS middleware that restricts browser-based cross-origin
 * requests to the configured allowed origins.
 *
 * @type {import('express').RequestHandler}
 */
export const corsMiddleware = cors(corsOptions);

/**
 * Maximum permitted request body size.
 *
 * @type {string}
 */
export const requestSizeLimit = '10kb';
