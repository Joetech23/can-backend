const express = require('express')
const { submitHomeCare } = require('./home-care.controller')

const router = express.Router()

// POST /api/home-care
router.post('/', submitHomeCare)

module.exports = router
