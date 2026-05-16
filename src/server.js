require('dotenv').config()
const express = require('express')
const cors = require('cors')
const { errorHandler, notFound } = require('./middleware/error.middleware')

// ── Route imports ─────────────────────────────────────────────────────────────
const authRoutes         = require('./modules/auth/auth.routes')
const contactRoutes      = require('./modules/contact/contact.routes')
const bookingRoutes      = require('./modules/bookings/bookings.routes')
const patientRoutes      = require('./modules/patients/patients.routes')
const requestRoutes      = require('./modules/requests/requests.routes')
const triageRoutes       = require('./modules/triage/triage.routes')
const consultationRoutes = require('./modules/consultations/consultations.routes')
const taskRoutes         = require('./modules/tasks/tasks.routes')
const timelineRoutes     = require('./modules/timeline/timeline.routes')
const paymentRoutes      = require('./modules/payments/payments.routes')
const orgEnquiryRoutes   = require('./modules/org-enquiries/org-enquiries.routes')
const careRequestRoutes  = require('./modules/care-requests/care-requests.routes')
const membershipRoutes   = require('./modules/memberships/memberships.routes')
const webhookRoutes      = require('./modules/webhooks/paystack-webhook.routes')
const homeCareRoutes     = require('./modules/home-care/home-care.routes')

// ── App setup ─────────────────────────────────────────────────────────────────
const app  = express()
const PORT = process.env.PORT || 5000

// ── CORS ─────────────────────────────────────────────────────────────────────
// Allowed origins: always include localhost for local dev + any origins
// set in env vars for staging/production.
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'https://careaccess.ng',
  'https://www.careaccess.ng',
  process.env.FRONTEND_URL,       // e.g. https://careaccess.ng (set on Railway)
  process.env.STAGING_URL,        // optional staging URL
].filter(Boolean)

app.use(cors({
  origin(origin, callback) {
    // Allow server-to-server requests (no Origin header) and Postman
    if (!origin) return callback(null, true)
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true)
    callback(new Error(`CORS: origin "${origin}" not allowed`))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}))

// ── Webhook routes MUST come before express.json() ───────────────────────────
// The Paystack webhook route uses express.raw() to receive the raw Buffer
// needed for HMAC-SHA512 signature verification. Applying express.json()
// globally before this route would parse the body and break signature checks.
app.use('/api/webhooks', webhookRoutes)

app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Care Access Nigeria — Backend API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  })
})

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',          authRoutes)
app.use('/api/contact',       contactRoutes)
app.use('/api/bookings',      bookingRoutes)
app.use('/api/patients',      patientRoutes)
app.use('/api/requests',      requestRoutes)
app.use('/api/triage',        triageRoutes)
app.use('/api/consultations', consultationRoutes)
app.use('/api/tasks',         taskRoutes)
app.use('/api/timeline',      timelineRoutes)
app.use('/api/payments',      paymentRoutes)
app.use('/api/org-enquiries', orgEnquiryRoutes)
app.use('/api/care-requests', careRequestRoutes)
app.use('/api/memberships',  membershipRoutes)
app.use('/api/home-care',    homeCareRoutes)
// /api/webhooks is mounted above express.json() — see comment near top of file

// ── 404 + error handlers (must be last) ──────────────────────────────────────
app.use(notFound)
app.use(errorHandler)

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀  CAN Backend API running`)
  console.log(`    Local:   http://localhost:${PORT}`)
  console.log(`    Health:  http://localhost:${PORT}/health`)
  console.log(`    Env:     ${process.env.NODE_ENV || 'development'}\n`)
})

module.exports = app
