const { createClient } = require('@supabase/supabase-js')

// Service role client — full DB access, bypasses RLS
// NEVER expose this key to the frontend
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

// Anon client — for verifying user JWTs only
const supabaseAuth = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
)

module.exports = { supabase, supabaseAuth }
