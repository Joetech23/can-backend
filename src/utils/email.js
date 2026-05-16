const { Resend } = require('resend')

const resend = new Resend(process.env.RESEND_API_KEY)

const FROM     = 'Care Access Nigeria <noreply@careaccess.ng>'
const REPLY_TO = 'info@careaccess.ng'
const STAFF    = 'info@careaccess.ng'

// ── Shared layout wrapper ─────────────────────────────────────────────────────

function layout(content) {
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>Care Access Nigeria</title>
    </head>
    <body style="margin:0;padding:0;background:#F5F8FC;font-family:'Inter',system-ui,sans-serif;color:#374151;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#F5F8FC;padding:40px 16px;">
        <tr>
          <td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

              <!-- Header -->
              <tr>
                <td style="background:#0a1f44;padding:28px 40px;border-radius:16px 16px 0 0;text-align:center;">
                  <p style="margin:0;font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.5px;">
                    Care Access <span style="color:#34d6c8;">Nigeria</span>
                  </p>
                  <p style="margin:6px 0 0;font-size:11px;color:rgba(255,255,255,0.5);letter-spacing:1px;text-transform:uppercase;">
                    Continuous care, with 24/7 clinical advice
                  </p>
                </td>
              </tr>

              <!-- Body -->
              <tr>
                <td style="background:#ffffff;padding:40px;border-radius:0 0 16px 16px;">
                  ${content}
                </td>
              </tr>

              <!-- Footer -->
              <tr>
                <td style="padding:24px 0 0;text-align:center;">
                  <p style="margin:0;font-size:12px;color:#9ca3af;">
                    Care Access Nigeria &mdash; <a href="https://careaccess.ng" style="color:#168ca2;text-decoration:none;">careaccess.ng</a>
                  </p>
                  <p style="margin:6px 0 0;font-size:11px;color:#d1d5db;">
                    &copy; ${new Date().getFullYear()} Care Access Nigeria. All rights reserved.
                  </p>
                </td>
              </tr>

            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `
}

function heading(text) {
  return `<h1 style="margin:0 0 8px;font-size:24px;font-weight:800;color:#0a1f44;line-height:1.2;">${text}</h1>`
}

function para(text) {
  return `<p style="margin:0 0 16px;font-size:15px;color:#4b5563;line-height:1.7;">${text}</p>`
}

function divider() {
  return `<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />`
}

function ctaButton(text, href) {
  return `
    <div style="text-align:center;margin:28px 0;">
      <a href="${href}" style="display:inline-block;padding:14px 32px;background:#168ca2;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;border-radius:12px;">
        ${text}
      </a>
    </div>
  `
}

function infoRow(label, value) {
  return `
    <tr>
      <td style="padding:8px 0;font-size:13px;color:#9ca3af;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;width:140px;">${label}</td>
      <td style="padding:8px 0;font-size:14px;color:#111827;font-weight:600;">${value}</td>
    </tr>
  `
}

// ── Email senders ─────────────────────────────────────────────────────────────

/**
 * Welcome email after membership activation.
 * @param {string} to       - member email
 * @param {string} name     - member full name
 * @param {string} plan     - 'personal' | 'family'
 * @param {string} cycle    - 'monthly' | 'yearly'
 * @param {string} nextDate - next billing date (YYYY-MM-DD)
 */
async function sendWelcomeEmail(to, name, plan, cycle, nextDate) {
  const planLabel  = plan === 'family' ? 'Family Care' : 'Personal Care'
  const cycleLabel = cycle === 'yearly' ? 'yearly' : 'monthly'
  const amount     = plan === 'family'
    ? (cycle === 'yearly' ? '₦920,000/year' : '₦85,000/month')
    : (cycle === 'yearly' ? '₦270,000/year' : '₦25,000/month')

  const html = layout(`
    ${heading(`Welcome to Care Access Nigeria, ${name.split(' ')[0]}!`)}
    ${para('Your membership is now active. You now have access to your dedicated care team, 24/7 clinical support, and continuous care — all in one place.')}
    ${divider()}
    <table cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 24px;">
      ${infoRow('Plan', planLabel)}
      ${infoRow('Billing', `${amount} (${cycleLabel})`)}
      ${infoRow('Next billing', nextDate)}
    </table>
    ${divider()}
    ${para('Your dedicated care team will reach out to introduce themselves and complete your health profile setup. You can also get started right away.')}
    ${ctaButton('Go to Your Dashboard', 'https://careaccess.ng/dashboard')}
    ${para('If you have any questions, reply to this email or reach us at <a href="mailto:info@careaccess.ng" style="color:#168ca2;">info@careaccess.ng</a>.')}
    <p style="margin:24px 0 0;font-size:13px;color:#9ca3af;">
      Care is provided by a dedicated clinical team that understands your medical history.
    </p>
  `)

  const { error } = await resend.emails.send({
    from:      FROM,
    reply_to:  REPLY_TO,
    to,
    subject:   `Welcome to Care Access Nigeria — Your ${planLabel} is active`,
    html,
  })

  if (error) {
    console.error('[email] sendWelcomeEmail failed:', error)
  }
}

/**
 * Booking confirmation email.
 * @param {string} to     - patient email
 * @param {string} name   - patient full name
 * @param {string} date   - preferred_date
 * @param {string} time   - preferred_time
 * @param {string} ref    - Paystack reference
 */
async function sendBookingConfirmation(to, name, date, time, ref) {
  const html = layout(`
    ${heading('Consultation Confirmed')}
    ${para(`Hi ${name.split(' ')[0]}, your consultation has been booked and your payment received.`)}
    ${divider()}
    <table cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 24px;">
      ${infoRow('Date', date)}
      ${infoRow('Time', time)}
      ${infoRow('Amount paid', '₦8,000')}
      ${infoRow('Reference', ref)}
    </table>
    ${divider()}
    ${para('A clinician will contact you at or before your requested time. Please ensure your phone is reachable and you are in a quiet, private space.')}
    ${para('If you need to reschedule or have questions, contact us at <a href="mailto:info@careaccess.ng" style="color:#168ca2;">info@careaccess.ng</a>.')}
    ${ctaButton('Book Another Consultation', 'https://careaccess.ng/book')}
  `)

  const { error } = await resend.emails.send({
    from:      FROM,
    reply_to:  REPLY_TO,
    to,
    subject:   'Your consultation is confirmed — Care Access Nigeria',
    html,
  })

  if (error) {
    console.error('[email] sendBookingConfirmation failed:', error)
  }
}

/**
 * Internal notification when a contact form is submitted.
 * @param {string} fromName    - sender name
 * @param {string} fromEmail   - sender email
 * @param {string} phone       - sender phone (optional)
 * @param {string} subject     - message subject
 * @param {string} message     - message body
 */
async function sendContactNotification(fromName, fromEmail, phone, subject, message) {
  const html = layout(`
    ${heading('New Contact Form Submission')}
    ${divider()}
    <table cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 24px;">
      ${infoRow('Name', fromName)}
      ${infoRow('Email', `<a href="mailto:${fromEmail}" style="color:#168ca2;">${fromEmail}</a>`)}
      ${phone ? infoRow('Phone', phone) : ''}
      ${subject ? infoRow('Subject', subject) : ''}
    </table>
    ${divider()}
    <p style="margin:0 0 8px;font-size:13px;color:#9ca3af;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Message</p>
    <div style="background:#F5F8FC;border-left:4px solid #168ca2;padding:16px;border-radius:0 8px 8px 0;margin:0 0 24px;">
      <p style="margin:0;font-size:14px;color:#374151;line-height:1.7;">${message.replace(/\n/g, '<br/>')}</p>
    </div>
    ${para(`Reply directly to <a href="mailto:${fromEmail}" style="color:#168ca2;">${fromEmail}</a> to respond.`)}
  `)

  const { error } = await resend.emails.send({
    from:      FROM,
    reply_to:  fromEmail,
    to:        STAFF,
    subject:   `Contact form: ${subject || 'General enquiry'} — from ${fromName}`,
    html,
  })

  if (error) {
    console.error('[email] sendContactNotification failed:', error)
  }
}

/**
 * Internal notification when an organisation enquiry is submitted.
 * @param {string} orgName        - organisation name
 * @param {string} contactName    - contact person name
 * @param {string} email          - contact email
 * @param {string} phone          - contact phone
 * @param {string|number} teamSize - team size
 * @param {string[]} services     - services interested in
 * @param {string} message        - additional message
 */
async function sendOrgEnquiryNotification(orgName, contactName, email, phone, teamSize, services, message) {
  const servicesList = Array.isArray(services) && services.length > 0
    ? services.join(', ')
    : 'Not specified'

  const html = layout(`
    ${heading('New Organisation Enquiry')}
    ${divider()}
    <table cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 24px;">
      ${infoRow('Organisation', orgName)}
      ${infoRow('Contact', contactName)}
      ${infoRow('Email', `<a href="mailto:${email}" style="color:#168ca2;">${email}</a>`)}
      ${infoRow('Phone', phone)}
      ${infoRow('Team size', teamSize)}
      ${infoRow('Interested in', servicesList)}
    </table>
    ${message ? `
      ${divider()}
      <p style="margin:0 0 8px;font-size:13px;color:#9ca3af;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Additional Notes</p>
      <div style="background:#F5F8FC;border-left:4px solid #168ca2;padding:16px;border-radius:0 8px 8px 0;margin:0 0 24px;">
        <p style="margin:0;font-size:14px;color:#374151;line-height:1.7;">${message.replace(/\n/g, '<br/>')}</p>
      </div>
    ` : ''}
    ${para(`Reply directly to <a href="mailto:${email}" style="color:#168ca2;">${email}</a> to follow up.`)}
  `)

  const { error } = await resend.emails.send({
    from:      FROM,
    reply_to:  email,
    to:        STAFF,
    subject:   `Org enquiry: ${orgName} — ${teamSize} staff`,
    html,
  })

  if (error) {
    console.error('[email] sendOrgEnquiryNotification failed:', error)
  }
}

/**
 * Payment failed email — sent when Paystack reports invoice.payment_failed.
 * @param {string} to       - member email
 * @param {string} name     - member full name (optional)
 * @param {string} plan     - 'personal' | 'family'
 */
async function sendPaymentFailedEmail(to, name, plan) {
  const planLabel = plan === 'family' ? 'Family Care' : 'Personal Care'
  const firstName = name ? name.split(' ')[0] : 'there'

  const html = layout(`
    ${heading('Action Required: Payment Failed')}
    ${para(`Hi ${firstName}, we were unable to process your renewal payment for your <strong>${planLabel}</strong> membership.`)}
    ${para('This may be due to insufficient funds, an expired card, or a temporary issue with your bank. Your membership will be suspended shortly if the payment is not resolved.')}
    ${divider()}
    ${para('To keep your care access uninterrupted, please update your payment method or contact your bank to authorise the charge.')}
    ${ctaButton('Update Payment Method', 'https://careaccess.ng/dashboard')}
    ${para('If you need help, reply to this email or contact us at <a href="mailto:info@careaccess.ng" style="color:#168ca2;">info@careaccess.ng</a>.')}
  `)

  const { error } = await resend.emails.send({
    from:      FROM,
    reply_to:  REPLY_TO,
    to,
    subject:   `Action required: payment failed for your ${planLabel} membership`,
    html,
  })

  if (error) {
    console.error('[email] sendPaymentFailedEmail failed:', error)
  }
}

/**
 * Internal notification when a home care support request is submitted.
 */
async function sendHomeCareNotification({
  full_name, phone, email, patient_location,
  support_type, preferred_start_date, duration, setting, description,
}) {
  const settingLabel = setting === 'hospital' ? 'Hospital bedside support' : 'Home support'

  const html = layout(`
    ${heading('New Home Care Support Request')}
    ${divider()}
    <table cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 24px;">
      ${infoRow('Name', full_name)}
      ${infoRow('Phone', `<a href="tel:${phone}" style="color:#168ca2;">${phone}</a>`)}
      ${infoRow('Email', `<a href="mailto:${email}" style="color:#168ca2;">${email}</a>`)}
      ${infoRow('Location', patient_location)}
      ${infoRow('Support type', support_type)}
      ${infoRow('Start date', preferred_start_date)}
      ${infoRow('Duration', duration)}
      ${infoRow('Setting', settingLabel)}
    </table>
    ${divider()}
    <p style="margin:0 0 8px;font-size:13px;color:#9ca3af;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">Care Needs</p>
    <div style="background:#F5F8FC;border-left:4px solid #168ca2;padding:16px;border-radius:0 8px 8px 0;margin:0 0 24px;">
      <p style="margin:0;font-size:14px;color:#374151;line-height:1.7;">${description.replace(/\n/g, '<br/>')}</p>
    </div>
    ${para(`Reply directly to <a href="mailto:${email}" style="color:#168ca2;">${email}</a> or call <a href="tel:${phone}" style="color:#168ca2;">${phone}</a> to follow up.`)}
  `)

  const { error } = await resend.emails.send({
    from:      FROM,
    reply_to:  email,
    to:        STAFF,
    subject:   `Home care request: ${support_type} — ${full_name}`,
    html,
  })

  if (error) {
    console.error('[email] sendHomeCareNotification failed:', error)
  }
}

module.exports = {
  sendWelcomeEmail,
  sendBookingConfirmation,
  sendContactNotification,
  sendOrgEnquiryNotification,
  sendPaymentFailedEmail,
  sendHomeCareNotification,
}
