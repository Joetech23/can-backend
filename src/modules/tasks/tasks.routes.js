const express = require('express')
const { listTasks, updateTask } = require('./tasks.controller')
const { requireAuth } = require('../../middleware/auth.middleware')

const router = express.Router()

// GET /api/tasks — list tasks (patient = own, staff = all or by patient_id)
router.get('/', requireAuth, listTasks)

// PATCH /api/tasks/:id — update task status
router.patch('/:id', requireAuth, updateTask)

module.exports = router
