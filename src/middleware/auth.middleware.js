const { supabase, supabaseAuth } = require('../utils/supabase')

/**
 * Validates the Bearer JWT from Supabase Auth.
 * Attaches req.user on success.
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized — no token provided' })
  }

  const token = authHeader.split(' ')[1]

  const {
    data: { user },
    error,
  } = await supabaseAuth.auth.getUser(token)

  if (error || !user) {
    return res.status(401).json({ success: false, error: 'Invalid or expired token' })
  }

  req.user = user
  next()
}

/**
 * Role-based access control middleware.
 * Must be used after requireAuth.
 * Usage: requireRole('admin', 'doctor')
 */
function requireRole(...roles) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Unauthorized' })
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', req.user.id)
      .single()

    if (error || !profile) {
      return res.status(403).json({ success: false, error: 'Could not verify role' })
    }

    if (!roles.includes(profile.role)) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Required: ${roles.join(' or ')}`,
      })
    }

    req.userRole = profile.role
    next()
  }
}

module.exports = { requireAuth, requireRole }
