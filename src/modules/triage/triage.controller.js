const { supabase } = require('../../utils/supabase')
const { logTimeline } = require('../../utils/action')

/**
 * POST /api/triage
 * Nurse records a triage assessment for an open request.
 * Updates request status → 'triaged'.
 */
async function submitTriage(req, res, next) {
  try {
    const nurseId = req.user.id
    const { request_id, symptoms, vitals, urgency_assessment, notes } = req.body

    if (!request_id || !symptoms || !urgency_assessment) {
      return res.status(400).json({
        success: false,
        error: 'request_id, symptoms, and urgency_assessment are required',
      })
    }

    // Verify the request exists and is open
    const { data: request, error: reqError } = await supabase
      .from('requests')
      .select('id, patient_id, status')
      .eq('id', request_id)
      .single()

    if (reqError || !request) {
      return res.status(404).json({ success: false, error: 'Request not found' })
    }

    if (request.status === 'completed' || request.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        error: `Cannot triage a request with status "${request.status}"`,
      })
    }

    // Save the triage note
    const { data: triage, error: triageError } = await supabase
      .from('triage_notes')
      .insert({
        request_id,
        patient_id:         request.patient_id,
        nurse_id:           nurseId,
        symptoms:           symptoms.trim(),
        vitals:             vitals ?? null,
        urgency_assessment: urgency_assessment.trim(),
        notes:              notes?.trim() ?? null,
      })
      .select()
      .single()

    if (triageError) throw triageError

    // Advance request status to 'triaged'
    await supabase
      .from('requests')
      .update({ status: 'triaged', updated_at: new Date().toISOString() })
      .eq('id', request_id)

    await logTimeline(
      request.patient_id,
      nurseId,
      'triage_completed',
      `Triage recorded — urgency: ${urgency_assessment}`,
      { triage_id: triage.id, request_id }
    )

    res.status(201).json({ success: true, triage })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/triage/:request_id
 * Returns triage notes for a given request.
 */
async function getTriageByRequest(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('triage_notes')
      .select('*')
      .eq('request_id', req.params.request_id)
      .order('created_at', { ascending: false })

    if (error) throw error

    res.json({ success: true, triage: data ?? [] })
  } catch (err) {
    next(err)
  }
}

module.exports = { submitTriage, getTriageByRequest }
