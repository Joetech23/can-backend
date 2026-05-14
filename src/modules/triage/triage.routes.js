const express = require('express')
const { submitTriage, getTriageByRequest } = require('./triage.controller')
const { requireAuth } = require('../../middleware/auth.middleware')
const { requireRole } = require('../../middleware/role.middleware')

const router = express.Router()

// POST /api/triage — nurse or doctor submits triage assessment
router.post('/', requireAuth, requireRole('nurse', 'doctor', 'admin'), submitTriage)

// GET /api/triage/:request_id — staff: get triage notes for a request
router.get('/:request_id', requireAuth, requireRole('nurse', 'doctor', 'admin'), getTriageByRequest)

module.exports = router
