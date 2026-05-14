const express = require('express')
const { submitContact } = require('./contact.controller')

const router = express.Router()

// POST /api/contact
router.post('/', submitContact)

module.exports = router
