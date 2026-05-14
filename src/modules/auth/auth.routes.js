const express = require('express')
const { signup, login, getMe } = require('./auth.controller')
const { requireAuth } = require('../../middleware/auth.middleware')

const router = express.Router()

// POST /api/auth/signup
router.post('/signup', signup)

// POST /api/auth/login
router.post('/login', login)

// GET /api/auth/me — protected
router.get('/me', requireAuth, getMe)

module.exports = router
