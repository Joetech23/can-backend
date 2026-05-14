const { supabase } = require('../../utils/supabase')
const { logTimeline } = require('../../utils/action')

const VALID_TYPES = ['consultation', 'follow_up', 'prescription_renewal', 'lab_test', 'referral', 'general']
const VALID_URGENCIES = ['routine', 'urgent', 'emergency']

/**
 * POST /api/requests
 * Patient creates a new clinical request (consultation, follow-up, etc.).
 */
async function createRequest(req, res, next) {
  try {
    const userId = req.user.id
    const { type = 'consultation', urgency = 'routine', description } = req.body

    if (!description || !description.trim()) {
      return res.status(400).json({ success: false, error: 'description is required' })
    }

    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ success: false, error: `Invalid type. Must be one of: ${VALID_TYPES.join(', ')}` })
    }

    if (!VALID_URGENCIES.includes(urgency)) {
      return res.status(400).json({ success: false, error: `Invalid urgency. Must be one of: ${VALID_URGENCIES.join(', ')}` })
    }

    // Get the patient record linked to this user
    const { data: patient } = await supabase
      .from('patients')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    if (!patient) {
      return res.status(400).json({
        success: false,
        error: 'Health profile not found. Please complete onboarding before creating requests.',
        code: 'ONBOARDING_REQUIRED',
      })
    }

    const { data: request, error } = await supabase
      .from('requests')
      .insert({
        patient_id:    patient.id,
        requested_by:  userId,
        type,
        urgency,
        description:   description.trim(),
        status:        'open',
      })
      .select()
      .single()

    if (error) throw error

    await logTimeline(
      patient.id,
      userId,
      'request_created',
      `New ${type} request submitted (${urgency})`,
      { request_id: request.id }
    )

    // TODO: If emergency, alert on-call nurse via FCM
    // if (urgency === 'emergency') await alertOnCallNurse(...)

    res.status(201).json({ success: true, request })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/requests
 * Returns requests for the authenticated user.
 * Patients see their own; staff (doctor/nurse/admin) see all.
 */
async function listRequests(req, res, next) {
  try {
    const userId = req.user.id

    // Check role to determine scope
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()

    const isStaff = ['doctor', 'nurse', 'admin'].includes(profile?.role)

    let query = supabase
      .from('requests')
      .select('*, patients(user_id, profiles!user_id(full_name, phone))')
      .order('created_at', { ascending: false })

    if (!isStaff) {
      // Patient: only their own requests
      const { data: patient } = await supabase
        .from('patients')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle()

      if (!patient) return res.json({ success: true, requests: [] })
      query = query.eq('patient_id', patient.id)
    }

    const { data, error } = await query

    if (error) throw error

    res.json({ success: true, requests: data ?? [] })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/requests/:id
 * Returns a single request.
 */
async function getRequestById(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('requests')
      .select('*, patients(user_id)')
      .eq('id', req.params.id)
      .single()

    if (error || !data) {
      return res.status(404).json({ success: false, error: 'Request not found' })
    }

    res.json({ success: true, request: data })
  } catch (err) {
    next(err)
  }
}

/**
 * PATCH /api/requests/:id/status
 * Updates the status of a request — staff only.
 */
async function updateStatus(req, res, next) {
  try {
    const { status } = req.body
    const validStatuses = ['open', 'triaged', 'in_consultation', 'completed', 'cancelled']

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` })
    }

    const { data: existing, error: fetchError } = await supabase
      .from('requests')
      .select('id, patient_id, status')
      .eq('id', req.params.id)
      .single()

    if (fetchError || !existing) {
      return res.status(404).json({ success: false, error: 'Request not found' })
    }

    const { data: updated, error } = await supabase
      .from('requests')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select()
      .single()

    if (error) throw error

    await logTimeline(
      existing.patient_id,
      req.user.id,
      'request_status_updated',
      `Request status changed from "${existing.status}" to "${status}"`,
      { request_id: existing.id }
    )

    res.json({ success: true, request: updated })
  } catch (err) {
    next(err)
  }
}

module.exports = { createRequest, listRequests, getRequestById, updateStatus }
