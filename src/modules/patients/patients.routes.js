const express = require('express')
const { onboarding, getMyProfile, getPatientById, getPatientHistory } = require('./patients.controller')
const { requireAuth } = require('../../middleware/auth.middleware')
const { requireActiveMembership } = require('../../middleware/membership.middleware')

const router = express.Router()

// POST /api/patients/onboarding — create/update own health profile
router.post('/onboarding', requireAuth, requireActiveMembership, onboarding)

// GET /api/patients/me — patient reads own profile (must come before /:id)
router.get('/me', requireAuth, getMyProfile)

// GET /api/patients/:id — staff view of any patient
router.get('/:id', requireAuth, getPatientById)

// GET /api/patients/:id/history — full EMR version history, staff only
router.get('/:id/history', requireAuth, getPatientHistory)

module.exports = router
