const { supabase } = require('../../utils/supabase')

const VALID_SERVICE_TYPES = [
  'home_visit_doctor',
  'home_visit_nurse',
  'lab_test',
  'medication_delivery',
  'specialist_referral',
  'emergency_support',
  'follow_up',
]

const URGENCY_MAP = {
  Emergency: 'emergency',
  'Home Visit': 'routine',
  'Lab Test': 'routine',
  'Medication Delivery': 'routine',
  'Hospital Support': 'urgent',
  Others: 'routine',
}

/**
 * POST /api/care-requests
 * Saves an additional care request from an existing or prospective member.
 * Emergency requests are flagged with urgency = 'emergency'.
 * TODO: For emergency urgency, trigger immediate staff alert via FCM/Resend.
 */
async function submitCareRequest(req, res, next) {
  try {
    const { full_name, email, phone, service_types, location, notes } = req.body

    if (!full_name || !email || !phone || !service_types || service_types.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'full_name, email, phone, and at least one service_type are required',
      })
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, error: 'Invalid email address' })
    }

    // Determine urgency — if any selected service is Emergency, flag the whole request
    const isEmergency = service_types.includes('Emergency')
    const urgency = isEmergency ? 'emergency' : 'routine'

    // Map frontend labels to DB enum values
    const serviceTypeMap = {
      'Home Visit':           'home_visit_doctor',
      'Lab Test':             'lab_test',
      'Medication Delivery':  'medication_delivery',
      'Hospital Support':     'specialist_referral',
      'Emergency':            'emergency_support',
      'Others':               'follow_up',
    }
    const primaryServiceType = serviceTypeMap[service_types[0]] || 'follow_up'

    const { error } = await supabase.from('care_requests').insert({
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      service_type: primaryServiceType,
      urgency,
      details: [
        service_types.join(', '),
        notes?.trim(),
      ].filter(Boolean).join('\n\n'),
      address: location?.trim() || null,
    })

    if (error) throw error

    // TODO: If emergency, send immediate alert to on-call nurse via FCM
    // if (isEmergency) await alertOnCallNurse({ full_name, phone, location })

    res.status(201).json({
      success: true,
      message: isEmergency
        ? 'Emergency request received. Our team will contact you immediately.'
        : 'Care request received. We will be in touch to confirm details.',
    })
  } catch (err) {
    next(err)
  }
}

module.exports = { submitCareRequest }
