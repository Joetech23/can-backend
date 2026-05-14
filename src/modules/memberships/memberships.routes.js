const express = require('express')
const { activateMembership } = require('./memberships.controller')
const { requireAuth } = require('../../middleware/auth.middleware')

const router = express.Router()

// POST /api/memberships/activate — verify Paystack payment and activate membership
// Requires Bearer token from signup
router.post('/activate', requireAuth, activateMembership)

module.exports = router
