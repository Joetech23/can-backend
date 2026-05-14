/**
 * Role-based access control middleware.
 * Must be used AFTER requireAuth (which attaches req.user and req.profile).
 *
 * Usage:
 *   router.get('/admin', requireAuth, requireRole('admin'), handler)
 *   router.post('/clinical', requireAuth, requireRole('doctor', 'nurse'), handler)
 */

const { supabase } = require('../utils/supabase')

/**
 * requireRole(...roles) — factory that returns a middleware.
 * Fetches the caller's profile role and checks it against allowed roles.
 */
function requireRole(...roles) {
  return async function roleGuard(req, res, next) {
    try {
      const userId = req.user?.id
      if (!userId) {
        return res.status(401).json({ success: false, error: 'Not authenticated' })
      }

      const { data: profile, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .single()

      if (error || !profile) {
        return res.status(403).json({ success: false, error: 'Profile not found' })
      }

      if (!roles.includes(profile.role)) {
        return res.status(403).json({
          success: false,
          error:   `Access denied. Required role: ${roles.join(' or ')}. Your role: ${profile.role}`,
        })
      }

      // Attach role for downstream use
      req.userRole = profile.role
      next()
    } catch (err) {
      next(err)
    }
  }
}

module.exports = { requireRole }
