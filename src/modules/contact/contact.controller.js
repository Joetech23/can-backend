const { supabase } = require('../../utils/supabase')
const { sendContactNotification } = require('../../utils/email')

/**
 * POST /api/contact
 * Saves a contact form submission to Supabase.
 * TODO: Add Resend email notification to info@careaccess.ng
 */
async function submitContact(req, res, next) {
  try {
    const { full_name, email, phone, subject, message } = req.body

    if (!full_name || !email || !message) {
      return res.status(400).json({
        success: false,
        error: 'full_name, email, and message are required',
      })
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, error: 'Invalid email address' })
    }

    const { error } = await supabase.from('contact_submissions').insert({
      full_name: full_name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || null,
      subject: subject || null,
      message: message.trim(),
    })

    if (error) throw error

    // Notify staff (non-blocking)
    sendContactNotification(
      full_name.trim(),
      email.trim().toLowerCase(),
      phone?.trim() || null,
      subject || null,
      message.trim()
    ).catch((e) => console.error('[contact] notification email failed (non-fatal):', e.message))

    res.status(201).json({ success: true, message: 'Message received' })
  } catch (err) {
    next(err)
  }
}

module.exports = { submitContact }
