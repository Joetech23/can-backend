const { supabase } = require('./supabase')

/**
 * Log an event to the timeline_events table.
 * Non-throwing — a failed timeline write should never break the main operation.
 */
async function logTimeline(patientId, actorId, eventType, description, metadata = {}) {
  const { error } = await supabase.from('timeline_events').insert({
    patient_id:  patientId,
    actor_id:    actorId,
    event_type:  eventType,
    description,
    metadata,
  })
  if (error) {
    console.error(`[Timeline] Failed to log "${eventType}" for patient ${patientId}:`, error.message)
  }
}

/**
 * Create a task record.
 * Non-throwing — a failed task creation should never break the consultation.
 */
async function createTask({ patient_id, consultation_id, request_id, type, title, description, assigned_to, due_date }) {
  const { error } = await supabase.from('tasks').insert({
    patient_id,
    consultation_id: consultation_id || null,
    request_id:      request_id      || null,
    type,
    title,
    description:     description     || null,
    status:          'pending',
    assigned_to:     assigned_to     || null,
    due_date:        due_date        || null,
  })
  if (error) {
    console.error(`[Tasks] Failed to create task "${title}" for patient ${patient_id}:`, error.message)
  }
}

module.exports = { logTimeline, createTask }
