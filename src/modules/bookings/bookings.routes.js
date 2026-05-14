const express = require('express')
const { createBooking, verifyPayment } = require('./bookings.controller')

const router = express.Router()

// POST /api/bookings — save pending booking before opening Paystack popup
router.post('/', createBooking)

// POST /api/bookings/verify-payment — verify Paystack reference and confirm booking
router.post('/verify-payment', verifyPayment)

module.exports = router
