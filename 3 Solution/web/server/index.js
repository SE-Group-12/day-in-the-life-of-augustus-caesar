import express from 'express'
import cors from 'cors'

const app = express()
const PORT = 3001

app.use(cors())
app.use(express.json())

// Simple Endpoint to check if the api is working
app.get("/api/health", (req, res) => {
    res.json({ ok: true })
})

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`)
})