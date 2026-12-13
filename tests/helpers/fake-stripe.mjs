import assert from 'node:assert/strict'

import { randomUUID } from 'node:crypto'

import { createRequire } from 'node:module'

import { resolve } from 'node:path'

import { ROOT } from './test-environment.mjs'

const require = createRequire(resolve(ROOT, 'apps/api/package.json'))

const Stripe = require('stripe')

function generateId(prefix) {
	return `${prefix}_${randomUUID().replaceAll('-', '')}`
}

function timestamp() {
	return Math.floor(Date.now() / 1000)
}

function requireIdempotencyKey(options, prefix) {
	const key = options?.idempotencyKey

	assert.equal(typeof key, 'string')

	assert.ok(
		key.startsWith(prefix),
		`Expected idempotency key starting with ${prefix}`,
	)

	return key
}

function getExisting(requests, key, params) {
	const previous = requests.get(key)

	if (!previous) {
		return null
	}

	assert.deepEqual(
		previous.params,
		params,
		'Idempotency key reused with different parameters',
	)

	return previous.id
}

export function createFakeStripe() {
	const sdk = new Stripe('sk_test_local_fake')

	const sessions = new Map()
	const refunds = new Map()

	const checkoutRequests = new Map()
	const refundRequests = new Map()

	const checkoutCalls = []
	const refundCalls = []

	function retrieveSession(id) {
		const session = sessions.get(id)

		assert.ok(session, `Unknown session: ${id}`)

		return structuredClone(session)
	}

	function retrieveRefund(id) {
		const refund = refunds.get(id)

		assert.ok(refund, `Unknown refund: ${id}`)

		return structuredClone(refund)
	}

	function createSession(params, options) {
		const key = requireIdempotencyKey(options, 'checkout:')

		checkoutCalls.push(key)

		const existingId = getExisting(checkoutRequests, key, params)

		if (existingId) {
			return retrieveSession(existingId)
		}

		assert.equal(params.mode, 'payment')

		assert.ok(params.metadata?.orderId)
		assert.ok(params.metadata?.paymentId)

		assert.ok(
			Array.isArray(params.line_items) && params.line_items.length > 0,
		)

		const amount = params.line_items.reduce((total, item) => {
			assert.equal(item.price_data.currency, 'usd')

			assert.ok(Number.isSafeInteger(item.price_data.unit_amount))

			assert.ok(Number.isSafeInteger(item.quantity))

			return total + item.price_data.unit_amount * item.quantity
		}, 0)

		const id = generateId('cs_test')

		const session = {
			id,
			object: 'checkout.session',
			mode: 'payment',
			status: 'open',
			payment_status: 'unpaid',
			payment_intent: null,
			livemode: false,
			amount_total: amount,
			amount_subtotal: amount,
			currency: 'usd',
			metadata: structuredClone(params.metadata),
			client_reference_id: params.client_reference_id,
			expires_at: params.expires_at ?? timestamp() + 86400,
			url: `https://checkout.stripe.com/c/pay/${id}`,
		}

		sessions.set(id, session)

		checkoutRequests.set(key, {
			id,
			params: structuredClone(params),
		})

		return structuredClone(session)
	}

	function completeSession(id) {
		const session = sessions.get(id)

		assert.ok(session)
		assert.equal(session.status, 'open')

		session.status = 'complete'
		session.payment_status = 'paid'
		session.payment_intent = generateId('pi')
		session.url = null

		return structuredClone(session)
	}

	function expireSession(id) {
		const session = sessions.get(id)

		assert.ok(session)
		assert.equal(session.status, 'open')

		session.status = 'expired'
		session.payment_status = 'unpaid'
		session.url = null

		return structuredClone(session)
	}

	function createRefund(params, options) {
		const key = requireIdempotencyKey(options, 'refund:')

		refundCalls.push(key)

		const existingId = getExisting(refundRequests, key, params)

		if (existingId) {
			return retrieveRefund(existingId)
		}

		const session = [...sessions.values()].find(
			(item) =>
				item.payment_intent === params.payment_intent &&
				item.payment_status === 'paid',
		)

		assert.ok(session, 'Refund requires a successful Payment Intent')

		assert.ok(Number.isSafeInteger(params.amount) && params.amount > 0)

		const refundedAmount = [...refunds.values()]
			.filter(
				(refund) =>
					refund.payment_intent === params.payment_intent &&
					refund.status !== 'failed' &&
					refund.status !== 'canceled',
			)
			.reduce((total, refund) => total + refund.amount, 0)

		assert.ok(
			refundedAmount + params.amount <= session.amount_total,
			'Provider rejected excessive refund',
		)

		const id = generateId('re')

		const refund = {
			id,
			object: 'refund',
			payment_intent: params.payment_intent,
			charge: `ch_${session.payment_intent.slice(3)}`,
			amount: params.amount,
			currency: session.currency,
			reason: params.reason,
			metadata: structuredClone(params.metadata ?? {}),
			status: 'succeeded',
			failure_reason: null,
			created: timestamp(),
		}

		refunds.set(id, refund)

		refundRequests.set(key, {
			id,
			params: structuredClone(params),
		})

		return structuredClone(refund)
	}

	function listRefunds(params = {}) {
		const matching = [...refunds.values()].filter(
			(refund) =>
				(!params.payment_intent ||
					refund.payment_intent === params.payment_intent) &&
				(!params.charge || refund.charge === params.charge),
		)

		const data = structuredClone(matching)

		const response = Promise.resolve({
			object: 'list',
			data,
			has_more: false,
			url: '/v1/refunds',
		})

		return Object.assign(response, {
			async *[Symbol.asyncIterator]() {
				for (const refund of data) {
					yield refund
				}
			},

			async autoPagingToArray({ limit }) {
				return data.slice(0, limit)
			},

			async autoPagingEach(handler) {
				for (const refund of data) {
					const result = await handler(refund)

					if (result === false) {
						break
					}
				}
			},
		})
	}

	const client = {
		webhooks: sdk.webhooks,

		checkout: {
			sessions: {
				async create(params, options) {
					return createSession(params, options)
				},

				async retrieve(id) {
					return retrieveSession(id)
				},
			},
		},

		refunds: {
			async create(params, options) {
				return createRefund(params, options)
			},

			async retrieve(id) {
				return retrieveRefund(id)
			},

			list: listRefunds,
		},
	}

	return {
		provider: { client },

		completeSession,
		expireSession,
		retrieveSession,
		retrieveRefund,

		overrideSession(id, changes) {
			const session = sessions.get(id)

			assert.ok(session)

			Object.assign(session, changes)
		},

		stats() {
			return {
				sessions: sessions.size,
				refunds: refunds.size,
				checkoutCalls: [...checkoutCalls],
				refundCalls: [...refundCalls],
			}
		},
	}
}
