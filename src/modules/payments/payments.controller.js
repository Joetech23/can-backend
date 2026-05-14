const { supabase } = require('../../utils/supabase')

/**
 * GET /api/payments
 * Admin-only: paginated list of payment history from memberships + bookings.
 * Supports ?status=active&plan=family&limit=20&offset=0
 */
async function listPayments(req, res, next) {
  try {
    const { status, plan, limit = 20, offset = 0 } = req.query

    let query = supabase
      .from('memberships')
      .select(`
        id,
        plan,
        billing_cycle,
        status,
        paystack_reference,
        amount_paid,
        next_billing_date,
        created_at,
        profiles!memberships_user_id_fkey (
          full_name,
          email: id
        )
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(Number(offset), Number(offset) + Number(limit) - 1)

    if (status) query = query.eq('status', status)
    if (plan)   query = query.eq('plan', plan)

    const { data, error, count } = await query
    if (error) throw error

    res.json({
      success:  true,
      payments: data ?? [],
      total:    count ?? 0,
      limit:    Number(limit),
      offset:   Number(offset),
    })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/payments/stats
 * Admin summary — total revenue, active members, plan breakdown.
 */
async function getPaymentStats(req, res, next) {
  try {
    const [activeRes, totalRes] = await Promise.all([
      supabase.from('memberships').select('plan', { count: 'exact' }).eq('status', 'active'),
      supabase.from('memberships').select('amount_paid').not('amount_paid', 'is', null),
    ])

    if (activeRes.error) throw activeRes.error
    if (totalRes.error)  throw totalRes.error

    const totalRevenue = (totalRes.data ?? []).reduce(
      (sum, row) => sum + (Number(row.amount_paid) || 0), 0
    )

    const planBreakdown = (activeRes.data ?? []).reduce((acc, row) => {
      acc[row.plan] = (acc[row.plan] ?? 0) + 1
      return acc
    }, {})

    res.json({
      success:        true,
      active_members: activeRes.count ?? 0,
      total_revenue:  totalRevenue,
      plan_breakdown: planBreakdown,
    })
  } catch (err) {
    next(err)
  }
}

module.exports = { listPayments, getPaymentStats }
