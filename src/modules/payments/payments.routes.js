const express = require('express')
const { listPayments, getPaymentStats } = require('./payments.controller')
const { requireAuth } = require('../../middleware/auth.middleware')
const { requireRole } = require('../../middleware/role.middleware')

const router = express.Router()

// All payment routes are admin-only
router.get('/',      requireAuth, requireRole('admin'), listPayments)
router.get('/stats', requireAuth, requireRole('admin'), getPaymentStats)

module.exports = router
