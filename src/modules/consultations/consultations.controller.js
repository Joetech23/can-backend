const { supabase } = require('../../utils/supabase')
const { logTimeline, createTask } = require('../../utils/action')

/**
 * POST /api/consultations
 * Doctor records a SOAP note for a patient request.
 * All four SOAP fields are required — partial notes are not allowed.
 * Auto-generates tasks from prescriptions and follow-up instructions.
 */
async function createConsultation(req, res, next) {
  try {
    const doctorId = req.user.id
    const {
      request_id,
      patient_id,
      subjective,
      objective,
      assessment,
      plan,
      prescriptions,   // Array: [{ drug, dosage, frequency, duration }]
      follow_up_date,
    } = req.body

    // All SOAP fields are mandatory
    if (!request_id || !patient_id || !subjective || !objective || !assessment || !plan) {
      return res.status(400).json({
        success: false,
        error: 'request_id, patient_id, and all four SOAP fields (subjective, objective, assessment, plan) are required',
      })
    }

    if (!subjective.trim() || !objective.trim() || !assessment.trim() || !plan.trim()) {
      return res.status(400).json({
        success: false,
        error: 'All SOAP fields must be non-empty',
      })
    }

    // Verify request exists
    const { data: request } = await supabase
      .from('requests')
      .select('id, patient_id, status')
      .eq('id', request_id)
      .single()

    if (!request) {
      return res.status(404).json({ success: false, error: 'Request not found' })
    }

    // Save the consultation
    const { data: consultation, error } = await supabase
      .from('consultations')
      .insert({
        request_id,
        patient_id,
        doctor_id:     doctorId,
        subjective:    subjective.trim(),
        objective:     objective.trim(),
        assessment:    assessment.trim(),
        plan:          plan.trim(),
        prescriptions: prescriptions ?? [],
        follow_up_date: follow_up_date ?? null,
      })
      .select()
      .single()

    if (error) throw error

    // Mark the request as in-consultation → completed
    await supabase
      .from('requests')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', request_id)

    await logTimeline(
      patient_id,
      doctorId,
      'consultation_completed',
      'SOAP consultation recorded',
      { consultation_id: consultation.id, request_id }
    )

    // Auto-generate tasks from prescriptions
    if (prescriptions && prescriptions.length > 0) {
      for (const rx of prescriptions) {
        await createTask({
          patient_id,
          consultation_id: consultation.id,
          request_id,
          type:        'prescription',
          title:       `Prescription: ${rx.drug}`,
          description: `${rx.dosage} — ${rx.frequency} for ${rx.duration}`,
          assigned_to: null,
          due_date:    null,
        })
      }
    }

    // Auto-generate follow-up task if a date was set
    if (follow_up_date) {
      await createTask({
        patient_id,
        consultation_id: consultation.id,
        request_id,
        type:        'follow_up',
        title:       'Follow-up consultation',
        description: `Scheduled follow-up from consultation on ${new Date().toLocaleDateString()}`,
        assigned_to: null,
        due_date:    follow_up_date,
      })
    }

    res.status(201).json({ success: true, consultation })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/consultations/patient/:patient_id
 * Returns consultation history for a patient.
 */
async function getConsultationsByPatient(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('consultations')
      .select('*')
      .eq('patient_id', req.params.patient_id)
      .order('created_at', { ascending: false })

    if (error) throw error

    res.json({ success: true, consultations: data ?? [] })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/consultations/:id
 * Returns a single consultation record.
 */
async function getConsultationById(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('consultations')
      .select('*')
      .eq('id', req.params.id)
      .single()

    if (error || !data) {
      return res.status(404).json({ success: false, error: 'Consultation not found' })
    }

    res.json({ success: true, consultation: data })
  } catch (err) {
    next(err)
  }
}

module.exports = { createConsultation, getConsultationsByPatient, getConsultationById }
