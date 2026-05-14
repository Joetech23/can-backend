const express = require('express')
const { getTimeline } = require('./timeline.controller')
const { requireAuth } = require('../../middleware/auth.middleware')

const router = express.Router()

// GET /api/timeline/:patient_id — full event timeline for a patient
router.get('/:patient_id', requireAuth, getTimeline)

module.exports = router
