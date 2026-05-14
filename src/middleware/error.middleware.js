/**
 * Central error handler — must be registered last in server.js.
 * Catches all errors passed via next(err).
 */
function errorHandler(err, req, res, next) {
  const status = err.status || 500
  const message = err.message || 'Internal server error'

  console.error(`[${new Date().toISOString()}] ${req.method} ${req.path} → ${status}: ${message}`)

  if (process.env.NODE_ENV !== 'production') {
    console.error(err.stack)
  }

  res.status(status).json({
    success: false,
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  })
}

/**
 * 404 handler — register before errorHandler but after all routes.
 */
function notFound(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.path}`,
  })
}

module.exports = { errorHandler, notFound }
