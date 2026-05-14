const { supabase } = require('../../utils/supabase')
const { verifyTransaction } = require('../../utils/paystack')
const { sendWelcomeEmail } = require('../../utils/email')

// Expected amounts per plan in kobo (₦ × 100)
const PLAN_AMOUNTS = {
  personal_monthly:  2500000,   // ₦25,000
  personal_yearly:  27000000,   // ₦270,000
  family_monthly:    8500000,   // ₦85,000
  family_yearly:    92000000,   // ₦920,000
}

/**
 * POST /api/memberships/activate
 * Called after Paystack popup reports success.
 * 1. Verifies the transaction server-side with Paystack
 * 2. Checks amount matches the expected plan price
 * 3. Activates the membership in the DB
 * 4. Logs to payments table
 * Requires: Authorization: Bearer <supabase_access_token>
 */
async function activateMembership(req, res, next) {
  try {
    const { paystack_reference, plan, billing_cycle } = req.body
    const userId = req.user.id

    if (!paystack_reference || !plan || !billing_cycle) {
      return res.status(400).json({
        success: false,
        error: 'paystack_reference, plan, and billing_cycle are required',
      })
    }

    const planKey = `${plan}_${billing_cycle}`
    const expectedAmount = PLAN_AMOUNTS[planKey]

    if (!expectedAmount) {
      return res.status(400).json({ success: false, error: `Invalid plan combination: ${planKey}` })
    }

    // 1. Verify with Paystack server-side
    const transaction = await verifyTransaction(paystack_reference)

    if (transaction.status !== 'success') {
      return res.status(400).json({
        success: false,
        error: `Payment not confirmed by Paystack. Status: ${transaction.status}`,
      })
    }

    // 2. Verify amount — allow small tolerance for currency rounding
    if (transaction.amount < expectedAmount) {
      return res.status(400).json({
        success: false,
        error: `Payment amount mismatch. Expected ₦${expectedAmount / 100}, got ₦${transaction.amount / 100}`,
      })
    }

    // 3. Calculate next billing date
    const now = new Date()
    const nextBillingDate = new Date(now)
    if (billing_cycle === 'monthly') {
      nextBillingDate.setMonth(nextBillingDate.getMonth() + 1)
    } else {
      nextBillingDate.setFullYear(nextBillingDate.getFullYear() + 1)
    }

    // 4. Activate membership — update pending row if one exists, otherwise insert fresh
    const activationData = {
      plan,
      billing_cycle,
      status:            'active',
      next_billing_date: nextBillingDate.toISOString().split('T')[0],
    }

    // Try to update an existing membership row for this user first
    const { data: existing } = await supabase
      .from('memberships')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle()

    let membershipError
    if (existing) {
      // Row exists — update it
      const { error } = await supabase
        .from('memberships')
        .update(activationData)
        .eq('user_id', userId)
      membershipError = error
    } else {
      // No row yet — insert
      const { error } = await supabase
        .from('memberships')
        .insert({ user_id: userId, ...activationData })
      membershipError = error
    }

    if (membershipError) {
      console.error('[memberships] activation DB error:', membershipError)
      const err = new Error(`Membership save failed: ${membershipError.message}`)
      err.status = 500
      throw err
    }

    // 5. Log to payments table (non-throwing — membership is already active so never fail here)
    const paymentType = `membership_${plan}_${billing_cycle}`
    const { error: paymentError } = await supabase.from('payments').insert({
      user_id:            userId,
      email:              transaction.customer?.email ?? null,
      type:               paymentType,
      amount:             transaction.amount,
      status:             'success',
      paystack_reference: paystack_reference,
      paystack_response:  transaction,
      metadata:           { plan, billing_cycle },
    })

    if (paymentError) {
      // Log but don't throw — membership is active, payment log failure is non-critical
      console.error('[memberships] payment log failed (non-fatal):', paymentError.message)
    }

    // Send welcome email (non-blocking — never fail the activation response)
    const userEmail = transaction.customer?.email
    if (userEmail) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', userId)
        .maybeSingle()

      sendWelcomeEmail(
        userEmail,
        profile?.full_name || 'Member',
        plan,
        billing_cycle,
        nextBillingDate.toISOString().split('T')[0]
      ).catch((e) => console.error('[memberships] welcome email failed (non-fatal):', e.message))
    }

    res.json({
      success: true,
      message: `${plan} membership activated successfully.`,
      next_billing_date: nextBillingDate.toISOString().split('T')[0],
    })
  } catch (err) {
    next(err)
  }
}

module.exports = { activateMembership }
