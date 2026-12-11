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
const allowedOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
];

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
            callback(null, true);
            return;
        }

        callback(new Error('Origin not permitted by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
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
