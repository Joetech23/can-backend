const { supabase } = require('../../utils/supabase')
const { verifyTransaction } = require('../../utils/paystack')
const { sendBookingConfirmation } = require('../../utils/email')

/**
 * POST /api/bookings
 * Saves a pending consultation booking before Paystack popup opens.
 * This ensures we have a record even if the user abandons payment.
 */
async function createBooking(req, res, next) {
  try {
    const { full_name, email, phone, preferred_date, preferred_time, paystack_reference } = req.body

    if (!full_name || !email || !phone || !preferred_date || !preferred_time || !paystack_reference) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: full_name, email, phone, preferred_date, preferred_time, paystack_reference',
      })
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, error: 'Invalid email address' })
    }

    const { data, error } = await supabase
      .from('consultation_bookings')
      .insert({
        full_name: full_name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        preferred_date,
        preferred_time,
        paystack_reference,
        payment_status: 'pending',
        status: 'pending',
        amount: 800000, // ₦8,000 in kobo
      })
      .select('id, paystack_reference, status')
      .single()

    if (error) throw error

    res.status(201).json({ success: true, booking: data })
  } catch (err) {
    next(err)
  }
}

/**
 * POST /api/bookings/verify-payment
 * Called after Paystack popup reports success.
 * Verifies the transaction with Paystack's API (server-side) before updating the DB.
 * NEVER trust the frontend payment success callback alone.
 */
async function verifyPayment(req, res, next) {
  try {
    const { reference } = req.body

    if (!reference) {
      return res.status(400).json({ success: false, error: 'Paystack reference is required' })
    }

    // 1. Verify with Paystack server-side
    const transaction = await verifyTransaction(reference)

    if (transaction.status !== 'success') {
      return res.status(400).json({
        success: false,
        error: `Payment not successful. Status: ${transaction.status}`,
      })
    }

    // 2. Check amount matches ₦8,000 (800000 kobo)
    if (transaction.amount < 800000) {
      return res.status(400).json({ success: false, error: 'Payment amount mismatch' })
    }

    // 3. Update booking to confirmed
    const { error: bookingError } = await supabase
      .from('consultation_bookings')
      .update({
        payment_status: 'paid',
        paid_at: new Date().toISOString(),
        paystack_response: transaction,
        status: 'confirmed',
      })
      .eq('paystack_reference', reference)

    if (bookingError) throw bookingError

    // 4. Log to payments table
    const { error: paymentError } = await supabase.from('payments').insert({
      email: transaction.customer.email,
      type: 'consultation',
      amount: transaction.amount,
      status: 'success',
      paystack_reference: reference,
      paystack_response: transaction,
    })

    if (paymentError) throw paymentError

    // Send booking confirmation email (non-blocking)
    const { data: booking } = await supabase
      .from('consultation_bookings')
      .select('full_name, email, preferred_date, preferred_time')
      .eq('paystack_reference', reference)
      .maybeSingle()

    if (booking) {
      sendBookingConfirmation(
        booking.email,
        booking.full_name,
        booking.preferred_date,
        booking.preferred_time,
        reference
      ).catch((e) => console.error('[bookings] confirmation email failed (non-fatal):', e.message))
    }

    res.json({ success: true, message: 'Payment verified. Booking confirmed.' })
  } catch (err) {
    next(err)
  }
}

module.exports = { createBooking, verifyPayment }
