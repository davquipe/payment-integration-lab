import test from 'node:test'

import assert from 'node:assert/strict'

import { createHmac, randomUUID } from 'node:crypto'

import { WEBHOOK_SECRET, queryDatabase } from './helpers/test-environment.mjs'

import { request, expectStatus } from './helpers/http-client.mjs'

import { startFinancialTestApp } from './helpers/financial-test-app.mjs'

const RUN_ID = randomUUID()

const PRODUCT_AMOUNT = 10000

const PASSWORD = `Financial-${RUN_ID}!`

async function createUser(label, admin = false) {
	const email = `${label}-${RUN_ID}@example.com`

	const registered = await request('/auth/register', {
		method: 'POST',
		body: {
			name: `Financial ${label}`,
			email,
			password: PASSWORD,
		},
	})

	expectStatus(registered, [200, 201])

	if (admin) {
		queryDatabase(
			`
        UPDATE users
        SET role = 'ADMIN'
        WHERE email = :'email';
      `,
			{ email },
		)
	}

	const loggedIn = await request('/auth/login', {
		method: 'POST',
		body: {
			email,
			password: PASSWORD,
		},
	})

	expectStatus(loggedIn, 200)

	assert.equal(loggedIn.body.user.role, admin ? 'ADMIN' : 'CUSTOMER')

	return {
		id: loggedIn.body.user.id,
		token: loggedIn.body.accessToken,
	}
}

async function createFixtures() {
	const customer = await createUser('customer')

	const other = await createUser('other')

	const admin = await createUser('admin', true)

	const product = await request('/products', {
		method: 'POST',
		token: admin.token,
		body: {
			name: 'Financial Test Product',
			slug: `financial-${RUN_ID}`,
			description: 'A dedicated product for financial integration tests.',
			unitAmount: PRODUCT_AMOUNT,
		},
	})

	expectStatus(product, 201)

	assert.equal(product.body.unitAmount, PRODUCT_AMOUNT)

	return {
		customer,
		other,
		admin,
		product: product.body,
	}
}

async function createOrder(fixtures) {
	const response = await request('/orders', {
		method: 'POST',
		token: fixtures.customer.token,
		body: {
			requestId: randomUUID(),
			items: [
				{
					productId: fixtures.product.id,
					quantity: 1,
				},
			],
		},
	})

	expectStatus(response, 201)

	assert.equal(response.body.totalAmount, PRODUCT_AMOUNT)

	assert.equal(response.body.status, 'PENDING')

	return response.body
}

async function checkout(fixtures, orderId) {
	const response = await request('/checkout/sessions', {
		method: 'POST',
		token: fixtures.customer.token,
		body: { orderId },
	})

	expectStatus(response, [200, 201])

	assert.equal(response.body.orderId, orderId)

	assert.equal(response.body.amount, PRODUCT_AMOUNT)

	return response.body
}

async function createCheckout(fixtures) {
	const order = await createOrder(fixtures)

	return checkout(fixtures, order.id)
}

async function getDetails(fixtures, orderId) {
	const response = await request(`/orders/${orderId}/details`, {
		token: fixtures.customer.token,
	})

	expectStatus(response, 200)

	return response.body
}

function createEvent(type, object) {
	return {
		id: `evt_test_${randomUUID()}`,
		object: 'event',
		type,
		livemode: false,
		created: Math.floor(Date.now() / 1000),
		data: {
			object,
		},
	}
}

async function sendEvent(event) {
	const payload = JSON.stringify(event)

	const timestamp = Math.floor(Date.now() / 1000)

	const signature = createHmac('sha256', WEBHOOK_SECRET)
		.update(`${timestamp}.${payload}`)
		.digest('hex')

	return request('/webhooks/stripe', {
		method: 'POST',
		rawBody: payload,
		headers: {
			'Stripe-Signature': `t=${timestamp},v1=${signature}`,
		},
	})
}

function eventCount(eventId) {
	const count = queryDatabase(
		`
      SELECT COUNT(*)
      FROM webhook_events
      WHERE stripe_event_id = :'event_id';
    `,
		{ event_id: eventId },
	)

	return Number(count)
}

function localPaymentCount(orderId) {
	const count = queryDatabase(
		`
      SELECT COUNT(*)
      FROM payments
      WHERE order_id = :'order_id'::uuid;
    `,
		{ order_id: orderId },
	)

	return Number(count)
}

function localRefundCount(paymentId) {
	const count = queryDatabase(
		`
      SELECT COUNT(*)
      FROM refunds
      WHERE payment_id = :'payment_id'::uuid;
    `,
		{ payment_id: paymentId },
	)

	return Number(count)
}

function reservedRefundAmount(paymentId) {
	const amount = queryDatabase(
		`
      SELECT COALESCE(SUM(amount), 0)
      FROM refunds
      WHERE payment_id = :'payment_id'::uuid
        AND status IN (
          'REQUESTED',
          'PENDING',
          'REQUIRES_ACTION',
          'SUCCEEDED'
        );
    `,
		{ payment_id: paymentId },
	)

	return Number(amount)
}

async function createPaidCheckout(fixtures, stripe) {
	const session = await createCheckout(fixtures)

	const completed = stripe.completeSession(session.sessionId)

	const event = createEvent('checkout.session.completed', completed)

	const response = await sendEvent(event)

	expectStatus(response, 200)

	assert.equal(eventCount(event.id), 1)

	const details = await getDetails(fixtures, session.orderId)

	assert.equal(details.order.status, 'PAID')

	assert.equal(details.payment.status, 'SUCCEEDED')

	return session
}

async function getRefundSummary(fixtures, paymentId) {
	const response = await request(`/payments/${paymentId}/refunds`, {
		token: fixtures.admin.token,
	})

	expectStatus(response, 200)

	assert.equal(response.body.paymentId, paymentId)

	return response.body
}

function refundPayload(amount) {
	return {
		requestId: randomUUID(),
		amount,
		reason: 'requested_by_customer',
	}
}

async function submitRefund(fixtures, paymentId, payload) {
	return request(`/payments/${paymentId}/refunds`, {
		method: 'POST',
		token: fixtures.admin.token,
		body: payload,
	})
}

test(
	'NEXUS financial integration suite',
	{ timeout: 240000 },

	async (t) => {
		const stripe = await startFinancialTestApp(t)

		const fixtures = await createFixtures()

		await t.test(
			'F01 — Checkout session creation is idempotent',
			async () => {
				const order = await createOrder(fixtures)

				const before = stripe.stats()

				const [first, second] = await Promise.all([
					checkout(fixtures, order.id),
					checkout(fixtures, order.id),
				])

				const third = await checkout(fixtures, order.id)

				assert.equal(first.paymentId, second.paymentId)

				assert.equal(first.sessionId, second.sessionId)

				assert.equal(first.sessionId, third.sessionId)

				assert.equal(stripe.stats().sessions - before.sessions, 1)

				assert.equal(localPaymentCount(order.id), 1)

				const keys = stripe
					.stats()
					.checkoutCalls.slice(before.checkoutCalls.length)

				assert.ok(keys.length > 0)

				assert.ok(
					keys.every((key) => key === `checkout:${first.paymentId}`),
				)
			},
		)

		await t.test(
			'F02 — Open Checkout Session does not confirm payment',
			async () => {
				const session = await createCheckout(fixtures)

				const details = await getDetails(fixtures, session.orderId)

				assert.equal(details.order.status, 'PENDING')

				assert.equal(details.payment.status, 'PENDING')

				assert.equal(details.financial.status, 'UNPAID')

				assert.equal(details.financial.paidAmount, 0)
			},
		)

		await t.test(
			'F03 — Signed webhook confirms order and payment',
			async () => {
				const session = await createPaidCheckout(fixtures, stripe)

				const details = await getDetails(fixtures, session.orderId)

				assert.equal(details.financial.status, 'PAID')

				assert.equal(details.financial.paidAmount, PRODUCT_AMOUNT)

				assert.equal(details.financial.netPaidAmount, PRODUCT_AMOUNT)

				assert.ok(details.payment.paidAt)
			},
		)

		await t.test(
			'F04 — Duplicate webhooks are processed once',
			async () => {
				const session = await createCheckout(fixtures)

				const completed = stripe.completeSession(session.sessionId)

				const event = createEvent(
					'checkout.session.completed',
					completed,
				)

				const responses = await Promise.all([
					sendEvent(event),
					sendEvent(event),
					sendEvent(event),
				])

				for (const response of responses) {
					expectStatus(response, 200)
				}

				assert.equal(eventCount(event.id), 1)

				const details = await getDetails(fixtures, session.orderId)

				assert.equal(details.order.status, 'PAID')

				assert.equal(localPaymentCount(session.orderId), 1)
			},
		)

		await t.test(
			'F05 — Stale expiration event cannot revert a paid order',
			async () => {
				const session = await createPaidCheckout(fixtures, stripe)

				const before = await getDetails(fixtures, session.orderId)

				const staleSession = {
					...stripe.retrieveSession(session.sessionId),
					status: 'expired',
					payment_status: 'unpaid',
					payment_intent: null,
				}

				const staleEvent = createEvent(
					'checkout.session.expired',
					staleSession,
				)

				const response = await sendEvent(staleEvent)

				expectStatus(response, 200)

				assert.equal(eventCount(staleEvent.id), 1)

				const after = await getDetails(fixtures, session.orderId)

				assert.equal(after.order.status, 'PAID')

				assert.equal(after.payment.status, 'SUCCEEDED')

				assert.equal(after.payment.paidAt, before.payment.paidAt)
			},
		)

		await t.test(
			'F06 — Reject provider amount mismatch without side effects',
			async () => {
				const session = await createCheckout(fixtures)

				stripe.completeSession(session.sessionId)

				stripe.overrideSession(session.sessionId, {
					amount_total: PRODUCT_AMOUNT - 1,
				})

				const event = createEvent(
					'checkout.session.completed',
					stripe.retrieveSession(session.sessionId),
				)

				const rejected = await sendEvent(event)

				expectStatus(rejected, 409)

				assert.equal(eventCount(event.id), 0)

				const pending = await getDetails(fixtures, session.orderId)

				assert.equal(pending.order.status, 'PENDING')

				assert.equal(pending.payment.status, 'PENDING')

				stripe.overrideSession(session.sessionId, {
					amount_total: PRODUCT_AMOUNT,
				})

				const accepted = await sendEvent(event)

				expectStatus(accepted, 200)

				assert.equal(eventCount(event.id), 1)

				const paid = await getDetails(fixtures, session.orderId)

				assert.equal(paid.order.status, 'PAID')
			},
		)

		await t.test(
			'F07 — Payment reconciliation enforces ownership',
			async () => {
				const session = await createCheckout(fixtures)

				stripe.completeSession(session.sessionId)

				const endpoint = `/payments/${session.paymentId}/reconcile`

				const forbidden = await request(endpoint, {
					method: 'POST',
					token: fixtures.other.token,
				})

				expectStatus(forbidden, 404)

				const pending = await getDetails(fixtures, session.orderId)

				assert.equal(pending.order.status, 'PENDING')

				const accepted = await request(endpoint, {
					method: 'POST',
					token: fixtures.customer.token,
				})

				expectStatus(accepted, 200)

				assert.equal(accepted.body.orderStatus, 'PAID')

				assert.equal(accepted.body.paymentStatus, 'SUCCEEDED')
			},
		)

		await t.test(
			'F08 — Expired checkout updates both financial states',
			async () => {
				const session = await createCheckout(fixtures)

				const expired = stripe.expireSession(session.sessionId)

				const event = createEvent('checkout.session.expired', expired)

				const response = await sendEvent(event)

				expectStatus(response, 200)

				assert.equal(eventCount(event.id), 1)

				const details = await getDetails(fixtures, session.orderId)

				assert.equal(details.order.status, 'EXPIRED')

				assert.equal(details.payment.status, 'EXPIRED')

				assert.equal(details.financial.paidAmount, 0)
			},
		)

		await t.test(
			'F09 — Partial and full refunds preserve historical payment',
			async () => {
				const session = await createPaidCheckout(fixtures, stripe)

				const first = await submitRefund(
					fixtures,
					session.paymentId,
					refundPayload(3000),
				)

				expectStatus(first, [200, 201])

				const partial = await getRefundSummary(
					fixtures,
					session.paymentId,
				)

				assert.equal(partial.refundedAmount, 3000)

				assert.equal(partial.availableAmount, 7000)

				assert.equal(partial.netAmount, 7000)

				assert.equal(partial.financialStatus, 'PARTIALLY_REFUNDED')

				const second = await submitRefund(
					fixtures,
					session.paymentId,
					refundPayload(7000),
				)

				expectStatus(second, [200, 201])

				const full = await getRefundSummary(fixtures, session.paymentId)

				assert.equal(full.refundedAmount, PRODUCT_AMOUNT)

				assert.equal(full.availableAmount, 0)
				assert.equal(full.netAmount, 0)

				assert.equal(full.financialStatus, 'REFUNDED')

				assert.equal(localRefundCount(session.paymentId), 2)

				const details = await getDetails(fixtures, session.orderId)

				assert.equal(details.order.status, 'PAID')

				assert.equal(details.payment.status, 'SUCCEEDED')

				assert.equal(details.financial.status, 'REFUNDED')

				assert.equal(details.financial.netPaidAmount, 0)
			},
		)

		await t.test(
			'F10 — Concurrent refunds cannot exceed available balance',
			async () => {
				const session = await createPaidCheckout(fixtures, stripe)

				const before = stripe.stats()

				const responses = await Promise.all([
					submitRefund(
						fixtures,
						session.paymentId,
						refundPayload(7000),
					),

					submitRefund(
						fixtures,
						session.paymentId,
						refundPayload(7000),
					),
				])

				const accepted = responses.filter((response) =>
					[200, 201].includes(response.status),
				)

				const rejected = responses.filter((response) =>
					[400, 409].includes(response.status),
				)

				assert.equal(accepted.length, 1)
				assert.equal(rejected.length, 1)

				assert.equal(stripe.stats().refunds - before.refunds, 1)

				const providerCalls = stripe
					.stats()
					.refundCalls.slice(before.refundCalls.length)

				assert.equal(
					new Set(providerCalls).size,
					1,
					'Backend must reject excess amount before calling Stripe',
				)

				assert.equal(reservedRefundAmount(session.paymentId), 7000)

				const summary = await getRefundSummary(
					fixtures,
					session.paymentId,
				)

				assert.equal(summary.availableAmount, 3000)

				assert.equal(summary.refundedAmount, 7000)
			},
		)

		await t.test(
			'F11 — Refund retries preserve request identity',
			async () => {
				const session = await createPaidCheckout(fixtures, stripe)

				const payload = refundPayload(2500)

				const before = stripe.stats()

				const first = await submitRefund(
					fixtures,
					session.paymentId,
					payload,
				)

				expectStatus(first, [200, 201])

				const repeated = await submitRefund(
					fixtures,
					session.paymentId,
					payload,
				)

				expectStatus(repeated, [200, 201])

				const summary = await getRefundSummary(
					fixtures,
					session.paymentId,
				)

				assert.equal(summary.refundedAmount, 2500)

				assert.equal(localRefundCount(session.paymentId), 1)

				assert.equal(stripe.stats().refunds - before.refunds, 1)

				const modified = await submitRefund(
					fixtures,
					session.paymentId,
					{
						...payload,
						amount: 3000,
					},
				)

				expectStatus(modified, 409)

				assert.equal(reservedRefundAmount(session.paymentId), 2500)
			},
		)

		await t.test(
			'F12 — Refund webhooks are persisted idempotently',
			async () => {
				const session = await createPaidCheckout(fixtures, stripe)

				const payload = refundPayload(1000)

				const created = await submitRefund(
					fixtures,
					session.paymentId,
					payload,
				)

				expectStatus(created, [200, 201])

				const summary = await getRefundSummary(
					fixtures,
					session.paymentId,
				)

				const refund = summary.refunds.find(
					(item) => item.requestId === payload.requestId,
				)

				assert.ok(refund)
				assert.ok(refund.stripeRefundId)

				const event = createEvent(
					'refund.created',
					stripe.retrieveRefund(refund.stripeRefundId),
				)

				expectStatus(await sendEvent(event), 200)

				expectStatus(await sendEvent(event), 200)

				assert.equal(eventCount(event.id), 1)

				assert.equal(localRefundCount(session.paymentId), 1)

				const final = await getRefundSummary(
					fixtures,
					session.paymentId,
				)

				assert.equal(final.refundedAmount, 1000)
			},
		)
	},
)
