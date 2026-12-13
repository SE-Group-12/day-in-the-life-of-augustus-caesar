import 'dotenv/config'
import express from 'express'

import { HOST, PORT } from './config.js'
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
app.use('/api', chatsRoutes)
app.use('/api', progressRoutes)
app.use('/api', chatRoutes)
app.use('/api', adminRoutes)

// Handle errors from routes and middleware consistently.
app.use(errorHandler)

app.listen(PORT, HOST, () => {
  console.log(`Server is running on http://${HOST}:${PORT}`)
})
