const { supabase } = require('../../utils/supabase')

/**
 * GET /api/timeline/:patient_id
 * Returns the full event timeline for a patient.
 * Staff can read any patient's timeline.
 * Patients can only read their own.
 */
async function getTimeline(req, res, next) {
  try {
    const userId  = req.user.id
    const { patient_id } = req.params
    const { limit = 50, offset = 0 } = req.query

    // If caller is a patient, verify they own this patient record
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single()

    const isStaff = ['doctor', 'nurse', 'admin'].includes(profile?.role)

    if (!isStaff) {
      const { data: patient } = await supabase
        .from('patients')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle()

      if (!patient || patient.id !== patient_id) {
        return res.status(403).json({ success: false, error: 'Access denied' })
      }
    }

    const { data, error, count } = await supabase
      .from('timeline_events')
      .select('*', { count: 'exact' })
      .eq('patient_id', patient_id)
      .order('created_at', { ascending: false })
      .range(Number(offset), Number(offset) + Number(limit) - 1)

    if (error) throw error

    res.json({
      success: true,
      events:  data ?? [],
      total:   count ?? 0,
      limit:   Number(limit),
      offset:  Number(offset),
    })
  } catch (err) {
    next(err)
  }
}

module.exports = { getTimeline }
