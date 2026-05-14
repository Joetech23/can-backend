const express = require('express')
const { submitOrgEnquiry } = require('./org-enquiries.controller')

const router = express.Router()

// POST /api/org-enquiries
router.post('/', submitOrgEnquiry)

module.exports = router
