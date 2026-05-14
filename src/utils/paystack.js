const axios = require('axios')

const paystackAPI = axios.create({
  baseURL: 'https://api.paystack.co',
  headers: {
    Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
    'Content-Type': 'application/json',
  },
})

/**
 * Verify a Paystack transaction by reference.
 * Always call this from the backend — never trust frontend-only confirmation.
 */
async function verifyTransaction(reference) {
  const { data } = await paystackAPI.get(`/transaction/verify/${encodeURIComponent(reference)}`)
  return data.data
}

/**
 * Create a Paystack subscription plan.
 */
async function createSubscription(payload) {
  const { data } = await paystackAPI.post('/subscription', payload)
  return data.data
}

module.exports = { paystackAPI, verifyTransaction, createSubscription }
