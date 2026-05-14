const { supabase } = require('../../utils/supabase')
const { logTimeline } = require('../../utils/action')

const VALID_STATUSES = ['pending', 'in_progress', 'done', 'cancelled']

/**
 * GET /api/tasks
 * Lists tasks.
 * - Patients see tasks linked to their own patient record.
 * - Staff (doctor/nurse/admin) see all tasks or tasks assigned to them.
 */
async function listTasks(req, res, next) {
  try {
    const userId = req.user.id
    const { status, patient_id } = req.query

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()

    const isStaff = ['doctor', 'nurse', 'admin'].includes(profile?.role)

    let query = supabase
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false })

    if (!isStaff) {
      // Patient: find their patient record, show their tasks
      const { data: patient } = await supabase
        .from('patients')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle()

      if (!patient) return res.json({ success: true, tasks: [] })
      query = query.eq('patient_id', patient.id)
    } else if (patient_id) {
      query = query.eq('patient_id', patient_id)
    }

    if (status && VALID_STATUSES.includes(status)) {
      query = query.eq('status', status)
    }

    const { data, error } = await query

    if (error) throw error

    res.json({ success: true, tasks: data ?? [] })
  } catch (err) {
    next(err)
  }
}

/**
 * PATCH /api/tasks/:id
 * Updates a task's status.
 * Logs a timeline event on completion.
 */
async function updateTask(req, res, next) {
  try {
    const { status } = req.body

    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`,
      })
    }

    const { data: existing } = await supabase
      .from('tasks')
      .select('id, patient_id, title, status')
      .eq('id', req.params.id)
      .single()

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Task not found' })
    }

    const { data: updated, error } = await supabase
      .from('tasks')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select()
      .single()

    if (error) throw error

    if (status === 'done') {
      await logTimeline(
        existing.patient_id,
        req.user.id,
        'task_completed',
        `Task completed: "${existing.title}"`,
        { task_id: existing.id }
      )
    }

    res.json({ success: true, task: updated })
  } catch (err) {
    next(err)
  }
}

module.exports = { listTasks, updateTask }
