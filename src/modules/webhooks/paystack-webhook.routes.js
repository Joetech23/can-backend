const express = require('express')
const { paystackWebhook } = require('./paystack-webhook.controller')

const router = express.Router()

/**
 * POST /api/webhooks/paystack
 *
 * express.raw() is applied specifically to this route so the controller
 * receives the raw Buffer needed for HMAC-SHA512 signature verification.
 *
 * DO NOT apply express.json() to this route — it must stay as raw bytes.
 * This route is mounted in server.js BEFORE the global express.json() middleware.
 */
router.post(
  '/paystack',
  express.raw({ type: 'application/json' }),
  paystackWebhook
)

module.exports = router
