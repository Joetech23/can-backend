const express = require('express')
const { submitCareRequest } = require('./care-requests.controller')

const router = express.Router()

// POST /api/care-requests
router.post('/', submitCareRequest)

module.exports = router
