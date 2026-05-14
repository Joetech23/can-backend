const express = require('express')
const { createConsultation, getConsultationsByPatient, getConsultationById } = require('./consultations.controller')
const { requireAuth } = require('../../middleware/auth.middleware')
const { requireRole } = require('../../middleware/role.middleware')

const router = express.Router()

// POST /api/consultations — doctor creates SOAP note + auto-generates tasks
router.post('/', requireAuth, requireRole('doctor', 'admin'), createConsultation)

// GET /api/consultations/patient/:patient_id — staff or patient viewing own history
router.get('/patient/:patient_id', requireAuth, getConsultationsByPatient)

// GET /api/consultations/:id — single consultation (auth only — controller checks ownership)
router.get('/:id', requireAuth, getConsultationById)

module.exports = router
