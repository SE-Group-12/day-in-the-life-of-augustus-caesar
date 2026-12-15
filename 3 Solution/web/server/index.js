/**
 * @fileoverview Configures the Express API, mounts middleware and routes, and starts the server.
 */
import 'dotenv/config'
import express from 'express'
import fs from 'node:fs'
import https from 'node:https'

import { HOST, PORT, TLS_CERT_FILE, TLS_KEY_FILE, TRUST_PROXY } from './config.js'
import { removeOldVisitors, requireVisitor } from './utils/visitor.js'
import { securityHeaders, corsMiddleware, requestSizeLimit } from './middleware/security.js'
import { apiLimiter } from './middleware/rateLimiter.js'
import { errorHandler } from './middleware/errorHandler.js'

import healthRoutes from './routes/health.js'
import dialogueRoutes from './routes/dialogue.js'
import chatsRoutes from './routes/chats.js'
import progressRoutes from './routes/progress.js'
import chatRoutes from './routes/chat.js'
import adminRoutes from './routes/admin.js'

// The game's server: sets up security, then hands each request to the matching file in routes/.
//
//   config.js     settings (chapters, favour rules, file locations)
//   routes/       the API endpoints the page calls
//   services/     the game logic (reply matching, player progress, endings, chats)
//   utils/        helpers (reading and writing files, removing personal details)
//   middleware/   security checks run before the routes

const app = express()

// Hide the Express version from HTTP responses.
app.disable('x-powered-by')

// Behind a host or proxy that handles HTTPS, trust it to pass on each visitor's real address
if (TRUST_PROXY > 0) app.set('trust proxy', TRUST_PROXY)

// Apply security-related HTTP headers.
app.use(securityHeaders)

// Restrict browser-based cross-origin requests.
app.use(corsMiddleware)

// Reject excessively large JSON request bodies.
app.use(
  express.json({
    limit: requestSizeLimit,
    strict: true,
  }),
)

// Limit repeated API requests.
app.use('/api', apiLimiter)

app.use('/api', healthRoutes)
app.use('/api', dialogueRoutes)
app.use('/api', adminRoutes)

// Each browser's story is its own: these need the page's visitor id (see utils/visitor.js)
app.use(['/api/chats', '/api/progress', '/api/chat'], requireVisitor)
app.use('/api', chatsRoutes)
app.use('/api', progressRoutes)
app.use('/api', chatRoutes)

// Handle errors from routes and middleware consistently.
app.use(errorHandler)

// Delete stories nobody has come back to for a while (R-SEC-03): at start-up, then every 6 hours
const sweep = () =>
  removeOldVisitors()
    .then((removed) => removed > 0 && console.log(`Removed ${removed} old visitor stories`))
    .catch((err) => console.error('Removing old visitor stories failed:', err))
sweep()
setInterval(sweep, 6 * 60 * 60 * 1000).unref()

// HTTPS when a certificate is configured (R-SEC-06), otherwise plain HTTP
if (TLS_CERT_FILE && TLS_KEY_FILE) {
  const credentials = { cert: fs.readFileSync(TLS_CERT_FILE), key: fs.readFileSync(TLS_KEY_FILE) }
  https.createServer(credentials, app).listen(PORT, HOST, () => {
    console.log(`Server is running on https://${HOST}:${PORT}`)
  })
} else {
  app.listen(PORT, HOST, () => {
    console.log(`Server is running on http://${HOST}:${PORT}`)
  })
}
