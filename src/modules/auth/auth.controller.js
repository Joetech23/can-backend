const { createClient } = require('@supabase/supabase-js')
const { supabase } = require('../../utils/supabase')

// Anon client used for auth operations
const supabaseAuth = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
)

/**
 * POST /api/auth/signup
 * Creates a new Supabase Auth user + profile + optional pending membership.
 */
async function signup(req, res, next) {
  try {
    const { email, password, full_name, phone, plan, billing_cycle } = req.body

    if (!email || !password || !full_name) {
      return res.status(400).json({
        success: false,
        error: 'email, password, and full_name are required',
      })
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters',
      })
    }

    const { data, error } = await supabaseAuth.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: full_name.trim(), role: 'patient' },
      },
    })

    if (error) throw error

    // Update profile with phone if provided
    if (phone && data.user) {
      await supabase
        .from('profiles')
        .update({ phone: phone.trim(), full_name: full_name.trim() })
        .eq('id', data.user.id)
    }

    // Create pending membership if plan selected
    if (plan && data.user) {
      await supabase.from('memberships').insert({
        user_id: data.user.id,
        plan,
        billing_cycle: billing_cycle || 'monthly',
        status: 'pending',
      })
    }

    res.status(201).json({
      success: true,
      user: {
        id: data.user?.id,
        email: data.user?.email,
      },
      session: data.session,
    })
  } catch (err) {
    // Supabase returns user-friendly errors — pass them through
    if (err.message?.includes('already registered')) {
      return res.status(409).json({ success: false, error: 'An account with this email already exists' })
    }
    next(err)
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required' })
    }

    const { data, error } = await supabaseAuth.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })

    if (error) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' })
    }

    res.json({
      success: true,
      user: { id: data.user.id, email: data.user.email },
      session: data.session,
    })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile + membership.
 */
async function getMe(req, res, next) {
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('id, full_name, phone, role, onboarding_complete, created_at, memberships(plan, billing_cycle, status, next_billing_date)')
      .eq('id', req.user.id)
      .single()

    if (error) throw error

    res.json({ success: true, profile })
  } catch (err) {
    next(err)
  }
}

module.exports = { signup, login, getMe }
