const express = require('express')
const { createRequest, listRequests, getRequestById, updateStatus } = require('./requests.controller')
const { requireAuth } = require('../../middleware/auth.middleware')
const { requireActiveMembership } = require('../../middleware/membership.middleware')

const router = express.Router()

// POST /api/requests — patient creates a request
router.post('/', requireAuth, requireActiveMembership, createRequest)

// GET /api/requests — list (patient = own, staff = all)
router.get('/', requireAuth, listRequests)

// GET /api/requests/:id — single request
router.get('/:id', requireAuth, getRequestById)

// PATCH /api/requests/:id/status — staff updates status
router.patch('/:id/status', requireAuth, updateStatus)

module.exports = router
