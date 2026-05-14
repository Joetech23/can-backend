const { supabase } = require('../utils/supabase')

/**
 * Blocks access to clinical endpoints for users without an active membership.
 * Must be used after requireAuth so req.user is set.
 *
 * Usage: router.post('/', requireAuth, requireActiveMembership, handler)
 */
async function requireActiveMembership(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, error: 'Unauthorized' })
  }

  const { data: membership, error } = await supabase
    .from('memberships')
    .select('status, plan, next_billing_date')
    .eq('user_id', req.user.id)
    .eq('status', 'active')
    .maybeSingle()

  if (error) {
    return res.status(500).json({ success: false, error: 'Could not verify membership status' })
  }

  if (!membership) {
    return res.status(403).json({
      success: false,
      error: 'An active membership is required to access this feature. Please activate your plan.',
      code:  'MEMBERSHIP_REQUIRED',
    })
  }

  // Attach membership info to request for downstream use if needed
  req.membership = membership
  next()
}

module.exports = { requireActiveMembership }
