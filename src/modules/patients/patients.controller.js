const { supabase } = require('../../utils/supabase')
const { logTimeline } = require('../../utils/action')

/**
 * POST /api/patients/onboarding
 * Creates or updates the authenticated patient's health profile.
 * Every update creates an immutable EMR version snapshot first.
 */
async function onboarding(req, res, next) {
  try {
    const userId = req.user.id
    const {
      allergies, current_medications, chronic_conditions,
      blood_type, emergency_contact_name, emergency_contact_phone,
    } = req.body

    // Check if patient record already exists
    const { data: existing } = await supabase
      .from('patients')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()

    if (existing) {
      // Snapshot the current state as a new version before overwriting
      const { data: lastVersion } = await supabase
        .from('emr_versions')
        .select('version')
        .eq('patient_id', existing.id)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle()

      await supabase.from('emr_versions').insert({
        patient_id:              existing.id,
        version:                 (lastVersion?.version ?? 0) + 1,
        allergies:               existing.allergies,
        current_medications:     existing.current_medications,
        chronic_conditions:      existing.chronic_conditions,
        blood_type:              existing.blood_type,
        emergency_contact_name:  existing.emergency_contact_name,
        emergency_contact_phone: existing.emergency_contact_phone,
        updated_by:              userId,
      })

      const { data: updated, error } = await supabase
        .from('patients')
        .update({
          allergies:               allergies               ?? existing.allergies,
          current_medications:     current_medications     ?? existing.current_medications,
          chronic_conditions:      chronic_conditions      ?? existing.chronic_conditions,
          blood_type:              blood_type              ?? existing.blood_type,
          emergency_contact_name:  emergency_contact_name  ?? existing.emergency_contact_name,
          emergency_contact_phone: emergency_contact_phone ?? existing.emergency_contact_phone,
          onboarding_completed_at: new Date().toISOString(),
          updated_at:              new Date().toISOString(),
        })
        .eq('user_id', userId)
        .select()
        .single()

      if (error) throw error

      await supabase.from('profiles').update({ onboarding_complete: true }).eq('id', userId)
      await logTimeline(existing.id, userId, 'emr_updated', 'Health profile updated')

      return res.json({ success: true, patient: updated })
    }

    // First-time onboarding — create the record
    const { data: created, error: createError } = await supabase
      .from('patients')
      .insert({
        user_id:                 userId,
        allergies:               allergies               || null,
        current_medications:     current_medications     || null,
        chronic_conditions:      chronic_conditions      || null,
        blood_type:              blood_type              || null,
        emergency_contact_name:  emergency_contact_name  || null,
        emergency_contact_phone: emergency_contact_phone || null,
        onboarding_completed_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (createError) throw createError

    await supabase.from('profiles').update({ onboarding_complete: true }).eq('id', userId)
    await logTimeline(created.id, userId, 'onboarding_completed', 'Patient health profile created')

    res.status(201).json({ success: true, patient: created })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/patients/me
 * Returns the authenticated patient's own health profile.
 */
async function getMyProfile(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('patients')
      .select('*')
      .eq('user_id', req.user.id)
      .maybeSingle()

    if (error) throw error

    if (!data) {
      return res.status(404).json({
        success: false,
        error: 'Health profile not found. Please complete onboarding.',
        code: 'ONBOARDING_REQUIRED',
      })
    }

    res.json({ success: true, patient: data })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/patients/:id
 * Returns a patient's full profile — staff only (doctor, nurse, admin).
 */
async function getPatientById(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('patients')
      .select('*, profiles!user_id(full_name, email, phone)')
      .eq('id', req.params.id)
      .single()

    if (error || !data) {
      return res.status(404).json({ success: false, error: 'Patient not found' })
    }

    res.json({ success: true, patient: data })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/patients/:id/history
 * Returns the full versioned EMR history for a patient — staff only.
 */
async function getPatientHistory(req, res, next) {
  try {
    const { data, error } = await supabase
      .from('emr_versions')
      .select('*')
      .eq('patient_id', req.params.id)
      .order('version', { ascending: false })

    if (error) throw error

    res.json({ success: true, history: data ?? [] })
  } catch (err) {
    next(err)
  }
}

module.exports = { onboarding, getMyProfile, getPatientById, getPatientHistory }
