const { supabase } = require('../../utils/supabase')
const { sendOrgEnquiryNotification } = require('../../utils/email')

/**
 * POST /api/org-enquiries
 * Saves an organisation enquiry from the contact form.
 * TODO: Notify sales team via Resend when enquiry lands.
 */
async function submitOrgEnquiry(req, res, next) {
  try {
    const { org_name, contact_name, email, phone, team_size, services_interested, message } = req.body

    if (!org_name || !contact_name || !email || !phone || !team_size) {
      return res.status(400).json({
        success: false,
        error: 'org_name, contact_name, email, phone, and team_size are required',
      })
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, error: 'Invalid email address' })
    }

    const { error } = await supabase.from('org_enquiries').insert({
      org_name: org_name.trim(),
      contact_name: contact_name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      team_size,
      services_interested: services_interested || [],
      message: message?.trim() || null,
    })

    if (error) throw error

    // Notify sales team (non-blocking)
    sendOrgEnquiryNotification(
      org_name.trim(),
      contact_name.trim(),
      email.trim().toLowerCase(),
      phone.trim(),
      team_size,
      services_interested || [],
      message?.trim() || null
    ).catch((e) => console.error('[org-enquiries] notification email failed (non-fatal):', e.message))

    res.status(201).json({ success: true, message: 'Enquiry received. Our team will be in touch shortly.' })
  } catch (err) {
    next(err)
  }
}

module.exports = { submitOrgEnquiry }
