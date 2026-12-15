/**
 * @fileoverview Exposes a lightweight endpoint for checking API server availability.
 */
import express from 'express'

// GET /api/health: a quick check that the server is running

const router = express.Router()

// Simple Endpoint to check if the api is working
router.get('/health', (req, res) => {
  res.json({ ok: true })
})

export default router
