const crypto = require('crypto')
const { supabase } = require('../../utils/supabase')
const { sendPaymentFailedEmail } = require('../../utils/email')

/**
 * Validate that an incoming request genuinely came from Paystack.
 * Paystack signs every webhook with HMAC-SHA512 using your secret key.
 * The signature is in the `x-paystack-signature` header.
 */
function validateSignature(rawBody, signature) {
  const expected = crypto
    .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
    .update(rawBody)
    .digest('hex')
  return expected === signature
}

// ── Event handlers ────────────────────────────────────────────────────────────

/**
 * charge.success
 * Fires whenever a one-off charge or a subscription renewal charge succeeds.
 * We use this to keep our payments table in sync and, for membership charges,
 * to advance the next_billing_date by one period.
 */
async function handleChargeSuccess(data) {
  const { reference, amount, customer, metadata } = data

  // Avoid double-processing if we already logged this reference
  const { data: existing } = await supabase
    .from('payments')
    .select('id')
    .eq('paystack_reference', reference)
    .maybeSingle()

  if (existing) return // Already processed — idempotent

  // Determine payment type from metadata (set when creating the charge)
  const plan          = metadata?.plan
  const billing_cycle = metadata?.billing_cycle
  const paymentType   = plan && billing_cycle
    ? `membership_${plan}_${billing_cycle}`
    : 'charge'

  // Find the user by email so we can update their membership
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', customer.email)
    .maybeSingle()

  // Log payment regardless of whether we can link it to a user
  await supabase.from('payments').insert({
    user_id:            profile?.id ?? null,
    email:              customer.email,
    type:               paymentType,
    amount,
    status:             'success',
    paystack_reference: reference,
    paystack_response:  data,
    metadata:           metadata ?? {},
  })

  // If this is a membership renewal charge, advance next_billing_date
  if (profile?.id && plan && billing_cycle) {
    const { data: membership } = await supabase
      .from('memberships')
      .select('next_billing_date')
      .eq('user_id', profile.id)
      .eq('status', 'active')
      .maybeSingle()

    if (membership) {
      const base = new Date(membership.next_billing_date)
      if (billing_cycle === 'monthly') {
        base.setMonth(base.getMonth() + 1)
      } else {
        base.setFullYear(base.getFullYear() + 1)
      }

      await supabase
        .from('memberships')
        .update({
          next_billing_date: base.toISOString().split('T')[0],
          status: 'active',
        })
        .eq('user_id', profile.id)
    }
  }
}

/**
 * subscription.create
 * Fires when Paystack creates a recurring subscription object.
 * We store the subscription_code so we can cancel it later if needed.
 */
async function handleSubscriptionCreate(data) {
  const { subscription_code, customer, plan: paystackPlan, status } = data

  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', customer.email)
    .maybeSingle()

  if (!profile) return

  // Store the Paystack subscription_code on the membership row
  await supabase
    .from('memberships')
    .update({
      paystack_subscription_code: subscription_code,
      paystack_plan_code:         paystackPlan?.plan_code ?? null,
      status: status === 'active' ? 'active' : 'pending',
    })
    .eq('user_id', profile.id)
}

/**
 * subscription.disable
 * Fires when a subscription is cancelled (by user or Paystack after max retries).
 */
async function handleSubscriptionDisable(data) {
  const { customer, subscription_code } = data

  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', customer.email)
    .maybeSingle()

  if (!profile) return

  await supabase
    .from('memberships')
    .update({ status: 'cancelled' })
    .eq('user_id', profile.id)
    .eq('paystack_subscription_code', subscription_code)
}

/**
 * invoice.payment_failed
 * Fires when a subscription renewal charge fails (e.g. card declined).
 * We mark the membership as past_due so the frontend can prompt the user
 * to update their payment method.
 */
async function handleInvoicePaymentFailed(data) {
  const { customer, subscription } = data

  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('email', customer.email)
    .maybeSingle()

  if (!profile) return

  await supabase
    .from('memberships')
    .update({ status: 'past_due' })
    .eq('user_id', profile.id)
    .eq('paystack_subscription_code', subscription?.subscription_code ?? '')

  // Send payment failed email (non-blocking)
  const { data: profile2 } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', profile.id)
    .maybeSingle()

  const { data: membership2 } = await supabase
    .from('memberships')
    .select('plan')
    .eq('user_id', profile.id)
    .maybeSingle()

  sendPaymentFailedEmail(
    customer.email,
    profile2?.full_name || null,
    membership2?.plan || 'personal'
  ).catch((e) => console.error('[webhook] payment failed email error (non-fatal):', e.message))
}

// ── Main handler ──────────────────────────────────────────────────────────────

/**
 * POST /api/webhooks/paystack
 *
 * Express middleware to expose this needs raw body access.
 * IMPORTANT: Register this route BEFORE express.json() middleware,
 * or use express.raw() on this route only (see webhooks.routes.js).
 */
async function paystackWebhook(req, res, next) {
  try {
    const signature = req.headers['x-paystack-signature']

    if (!signature) {
      return res.status(400).json({ error: 'Missing Paystack signature header' })
    }

    // req.body at this point is the raw Buffer (see routes file)
    const rawBody = req.body
    if (!validateSignature(rawBody, signature)) {
      return res.status(401).json({ error: 'Invalid webhook signature' })
    }

    // Parse the verified JSON payload
    const payload = JSON.parse(rawBody.toString('utf8'))
    const { event, data } = payload

    // Acknowledge immediately — Paystack expects 200 within 5 seconds
    res.status(200).json({ received: true })

    // Process asynchronously so we don't block the response
    setImmediate(async () => {
      try {
        switch (event) {
          case 'charge.success':
            await handleChargeSuccess(data)
            break
          case 'subscription.create':
            await handleSubscriptionCreate(data)
            break
          case 'subscription.disable':
            await handleSubscriptionDisable(data)
            break
          case 'invoice.payment_failed':
            await handleInvoicePaymentFailed(data)
            break
          default:
            // Unhandled event type — safely ignored
            break
        }
      } catch (err) {
        console.error(`[Paystack Webhook] Error processing event "${event}":`, err)
      }
    })
  } catch (err) {
    next(err)
  }
}

module.exports = { paystackWebhook }
