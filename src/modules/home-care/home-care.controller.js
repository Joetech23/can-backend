const { createClient } = require('@supabase/supabase-js')
const { sendHomeCareNotification } = require('../../utils/email')

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
)

/**
 * POST /api/home-care
 * Save a home care support request and notify staff.
 */
async function submitHomeCare(req, res) {
  const {
    full_name,
    phone,
    email,
    patient_location,
    support_type,
    preferred_start_date,
    duration,
    setting,
    description,
  } = req.body

  // Basic validation
  const required = { full_name, phone, email, patient_location, support_type, preferred_start_date, duration, setting, description }
  const missing = Object.entries(required)
    .filter(([, v]) => !v || String(v).trim() === '')
    .map(([k]) => k)

  if (missing.length > 0) {
    return res.status(400).json({
      success: false,
      message: `Missing required fields: ${missing.join(', ')}`,
    })
  }

  // Validate setting value
  if (!['home', 'hospital'].includes(setting)) {
    return res.status(400).json({ success: false, message: 'Invalid setting value. Must be "home" or "hospital".' })
  }

  // Save to Supabase
  const { error: dbError } = await supabase
    .from('home_care_requests')
    .insert({
      full_name:            full_name.trim(),
      phone:                phone.trim(),
      email:                email.trim().toLowerCase(),
      patient_location:     patient_location.trim(),
      support_type:         support_type.trim(),
      preferred_start_date,
      duration:             duration.trim(),
      setting,
      description:          description.trim(),
      status:               'pending',
    })

  if (dbError) {
    console.error('[home-care] DB insert error:', dbError)
    return res.status(500).json({ success: false, message: 'Failed to save request. Please try again.' })
  }

  // Notify staff — non-blocking
  sendHomeCareNotification({
    full_name, phone, email, patient_location,
    support_type, preferred_start_date, duration, setting, description,
  }).catch(e => console.error('[home-care] Email notification failed:', e))

  return res.status(201).json({
    success: true,
    message: 'Thank you for contacting Care Access Nigeria. A member of our clinical team will review your request and contact you shortly.',
  })
}

module.exports = { submitHomeCare }
