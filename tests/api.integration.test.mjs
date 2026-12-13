import test from 'node:test'

import assert from 'node:assert/strict'

import { createHmac, randomUUID } from 'node:crypto'

import {
	ORIGIN,
	WEBHOOK_SECRET,
	queryDatabase,
	startTestApi,
} from './helpers/test-environment.mjs'

import {
	request,
	expectStatus,
	getRefreshCookie,
} from './helpers/http-client.mjs'

const RUN_ID = randomUUID()

const PASSWORD = `Integration-${RUN_ID}!`

const CUSTOMER = {
	name: 'Integration Customer',
	email: `customer-${RUN_ID}@example.com`,
	password: PASSWORD,
}

const OTHER_CUSTOMER = {
	name: 'Integration Other Customer',
	email: `other-${RUN_ID}@example.com`,
	password: PASSWORD,
}

const ADMIN = {
	name: 'Integration Administrator',
	email: `admin-${RUN_ID}@example.com`,
	password: PASSWORD,
}

async function register(user) {
	const response = await request('/auth/register', {
		method: 'POST',
		body: user,
	})

	expectStatus(response, [200, 201], 'Register user')
}

async function login(user) {
	const response = await request('/auth/login', {
		method: 'POST',
		body: {
			email: user.email,
			password: user.password,
		},
	})

	expectStatus(response, 200, 'Login')

	assert.equal(typeof response.body.accessToken, 'string')

	assert.equal(response.body.user.email, user.email)

	return response
}

async function createFixtures() {
	await register(CUSTOMER)
	await register(OTHER_CUSTOMER)
	await register(ADMIN)

	const adminId = queryDatabase(
		`
      UPDATE users
      SET role = 'ADMIN'
      WHERE email = :'email'
      RETURNING id;
    `,
		{
			email: ADMIN.email,
		},
	)

	assert.match(adminId, /^[0-9a-f-]{36}$/i)

	const customerSession = await login(CUSTOMER)

	const otherSession = await login(OTHER_CUSTOMER)

	const adminSession = await login(ADMIN)

	assert.equal(customerSession.body.user.role, 'CUSTOMER')

	assert.equal(adminSession.body.user.role, 'ADMIN')

	const customerToken = customerSession.body.accessToken

	const otherToken = otherSession.body.accessToken

	const adminToken = adminSession.body.accessToken

	const response = await request('/products', {
		method: 'POST',
		token: adminToken,
		body: {
			name: 'Integration Test Product',
			slug: `integration-${RUN_ID}`,
			description:
				'A dedicated product for automated integration testing.',
			unitAmount: 1299,
		},
	})

	expectStatus(response, 201, 'Create fixture product')

	assert.equal(response.body.unitAmount, 1299)

	assert.equal(response.body.isActive, true)

	return {
		customerId: customerSession.body.user.id,

		customerToken,
		otherToken,
		adminToken,

		product: response.body,
	}
}

function createOrderPayload(productId, quantity = 2) {
	return {
		requestId: randomUUID(),
		items: [
			{
				productId,
				quantity,
			},
		],
	}
}

function signedHeader(
	payload,
	secret = WEBHOOK_SECRET,
	timestamp = Math.floor(Date.now() / 1000),
) {
	const signature = createHmac('sha256', secret)
		.update(`${timestamp}.${payload}`)
		.digest('hex')

	return `t=${timestamp},v1=${signature}`
}

function createWebhookEvent({ livemode = false } = {}) {
	return {
		id: `evt_integration_${randomUUID()}`,
		object: 'event',
		created: Math.floor(Date.now() / 1000),
		livemode,
		type: 'checkout.session.completed',
		data: {
			object: {
				id: `cs_test_${randomUUID()}`,
				object: 'checkout.session',
				mode: 'payment',
				status: 'complete',
				payment_status: 'paid',
				metadata: {},
			},
		},
	}
}

async function sendWebhook(payload, signature) {
	return request('/webhooks/stripe', {
		method: 'POST',
		rawBody: payload,
		headers: signature
			? {
					'Stripe-Signature': signature,
				}
			: {},
	})
}

test(
	'NEXUS API integration suite',
	{ timeout: 240000 },

	async (t) => {
		await startTestApi(t)

		const fixtures = await createFixtures()

		const { customerId, customerToken, otherToken, adminToken, product } =
			fixtures

		const orderPayload = createOrderPayload(product.id)

		const createdOrder = await request('/orders', {
			method: 'POST',
			token: customerToken,
			body: orderPayload,
		})

		expectStatus(createdOrder, 201, 'Create fixture order')

		const order = createdOrder.body

		assert.equal(order.status, 'PENDING')

		assert.equal(order.totalAmount, 2598)

		await t.test('01 — API readiness', async () => {
			const response = await request('/health/ready')

			expectStatus(response, 200)

			assert.equal(response.body.database, 'connected')
		})

		await t.test('02 — Reject invalid credentials', async () => {
			const response = await request('/auth/login', {
				method: 'POST',
				body: {
					email: CUSTOMER.email,
					password: 'IncorrectPassword123!',
				},
			})

			expectStatus(response, 401)
		})

		await t.test(
			'03 — Reject untrusted authentication origin',
			async () => {
				const response = await request('/auth/login', {
					method: 'POST',
					origin: 'https://untrusted.example',
					body: {
						email: CUSTOMER.email,
						password: CUSTOMER.password,
					},
				})

				expectStatus(response, 403)
			},
		)

		await t.test(
			'04 — Reject registration privilege escalation',
			async () => {
				const response = await request('/auth/register', {
					method: 'POST',
					body: {
						name: 'Unauthorized Administrator',
						email: `forbidden-${RUN_ID}@example.com`,
						password: PASSWORD,
						role: 'ADMIN',
					},
				})

				expectStatus(response, 400)
			},
		)

		await t.test(
			'05 — Verify secure refresh cookie and rotation',
			async () => {
				const session = await login(CUSTOMER)

				const original = getRefreshCookie(session)

				assert.equal(original.httpOnly, true)
				assert.equal(original.sameSite, true)
				assert.equal(original.path, true)

				assert.ok(
					!('refreshToken' in session.body),
					'Refresh token must not be exposed in JSON',
				)

				const refreshed = await request('/auth/refresh', {
					method: 'POST',
					cookie: original.value,
				})

				expectStatus(refreshed, 200)

				const rotated = getRefreshCookie(refreshed)

				assert.ok(
					original.value !== rotated.value,
					'Refresh token must rotate',
				)

				const replay = await request('/auth/refresh', {
					method: 'POST',
					cookie: original.value,
				})

				expectStatus(replay, 401)
			},
		)

		await t.test(
			'06 — Logout revokes the authenticated session',
			async () => {
				const session = await login(CUSTOMER)

				const cookie = getRefreshCookie(session)

				const token = session.body.accessToken

				const before = await request('/auth/me', { token })

				expectStatus(before, 200)

				const logout = await request('/auth/logout', {
					method: 'POST',
					token,
					cookie: cookie.value,
				})

				expectStatus(logout, 204)

				const after = await request('/auth/me', { token })

				expectStatus(after, 401)

				const refresh = await request('/auth/refresh', {
					method: 'POST',
					cookie: cookie.value,
				})

				expectStatus(refresh, 401)
			},
		)

		await t.test(
			'07 — Anonymous users cannot access admin endpoints',
			async () => {
				const endpoints = [
					'/admin/dashboard',
					'/admin/products',
					'/admin/orders',
					`/admin/orders/${order.id}`,
				]

				for (const endpoint of endpoints) {
					const response = await request(endpoint)

					expectStatus(response, 401, endpoint)
				}
			},
		)

		await t.test('08 — Enforce administrator RBAC', async () => {
			const endpoints = [
				'/admin/dashboard',
				'/admin/products',
				'/admin/orders',
				`/admin/orders/${order.id}`,
			]

			for (const endpoint of endpoints) {
				const forbidden = await request(endpoint, {
					token: customerToken,
				})

				expectStatus(forbidden, 403, endpoint)

				const authorized = await request(endpoint, {
					token: adminToken,
				})

				expectStatus(authorized, 200, endpoint)
			}

			const forbiddenRefund = await request(
				`/payments/${randomUUID()}/refunds`,
				{
					method: 'POST',
					token: customerToken,
					body: {
						requestId: randomUUID(),
						amount: 100,
						reason: 'requested_by_customer',
					},
				},
			)

			expectStatus(forbiddenRefund, 403)
		})

		await t.test('09 — Reject client-controlled order prices', async () => {
			const response = await request('/orders', {
				method: 'POST',
				token: customerToken,
				body: {
					...createOrderPayload(product.id),
					totalAmount: 1,
				},
			})

			expectStatus(response, 400)
		})

		await t.test('10 — Reject invalid product quantities', async () => {
			for (const quantity of [0, -1, 11, 1.5]) {
				const response = await request('/orders', {
					method: 'POST',
					token: customerToken,
					body: createOrderPayload(product.id, quantity),
				})

				expectStatus(response, 400)
			}
		})

		await t.test(
			'11 — Sequential order creation is idempotent',
			async () => {
				const response = await request('/orders', {
					method: 'POST',
					token: customerToken,
					body: orderPayload,
				})

				expectStatus(response, [200, 201])

				assert.equal(response.body.id, order.id)

				assert.equal(response.body.totalAmount, order.totalAmount)
			},
		)

		await t.test(
			'12 — Concurrent order creation is idempotent',
			async () => {
				const payload = createOrderPayload(product.id)

				const responses = await Promise.all(
					Array.from({ length: 5 }, () =>
						request('/orders', {
							method: 'POST',
							token: customerToken,
							body: payload,
						}),
					),
				)

				for (const response of responses) {
					expectStatus(response, [200, 201])
				}

				const ids = new Set(
					responses.map((response) => response.body.id),
				)

				assert.equal(ids.size, 1)

				const count = queryDatabase(
					`
            SELECT COUNT(*)
            FROM orders
            WHERE user_id = :'user_id'::uuid
              AND request_id = :'request_id'::uuid;
          `,
					{
						user_id: customerId,
						request_id: payload.requestId,
					},
				)

				assert.equal(Number(count), 1)
			},
		)

		await t.test(
			'13 — Reject idempotency key reuse with different payload',
			async () => {
				const response = await request('/orders', {
					method: 'POST',
					token: customerToken,
					body: {
						requestId: orderPayload.requestId,
						items: [
							{
								productId: product.id,
								quantity: 3,
							},
						],
					},
				})

				expectStatus(response, 409)
			},
		)

		await t.test(
			'14 — Enforce order ownership and details authorization',
			async () => {
				const endpoints = [
					`/orders/${order.id}`,
					`/orders/${order.id}/details`,
				]

				for (const endpoint of endpoints) {
					const owned = await request(endpoint, {
						token: customerToken,
					})

					expectStatus(owned, 200)

					const foreign = await request(endpoint, {
						token: otherToken,
					})

					expectStatus(foreign, 404)
				}

				const details = await request(`/orders/${order.id}/details`, {
					token: customerToken,
				})

				expectStatus(details, 200)

				assert.equal(details.body.order.id, order.id)

				assert.equal(details.body.payment, null)

				assert.equal(details.body.financial.status, 'UNPAID')

				assert.equal(details.body.financial.paidAmount, 0)
			},
		)

		await t.test(
			'15 — Product lifecycle preserves historical order snapshots',
			async () => {
				const updated = await request(`/products/${product.id}`, {
					method: 'PATCH',
					token: adminToken,
					body: {
						unitAmount: 1999,
					},
				})

				expectStatus(updated, 200)

				const deactivated = await request(
					`/admin/products/${product.id}/availability`,
					{
						method: 'PATCH',
						token: adminToken,
						body: {
							isActive: false,
						},
					},
				)

				expectStatus(deactivated, 200)

				assert.equal(deactivated.body.isActive, false)

				const publicProduct = await request(`/products/${product.id}`)

				expectStatus(publicProduct, 404)

				const inactiveProducts = await request(
					`/admin/products?availability=inactive&search=${product.slug}`,
					{
						token: adminToken,
					},
				)

				expectStatus(inactiveProducts, 200)

				assert.ok(
					inactiveProducts.body.data.some(
						(item) => item.id === product.id && !item.isActive,
					),
				)

				const historical = await request(`/orders/${order.id}`, {
					token: customerToken,
				})

				expectStatus(historical, 200)

				assert.equal(historical.body.totalAmount, 2598)

				assert.equal(historical.body.items[0].unitAmount, 1299)

				const reactivated = await request(
					`/admin/products/${product.id}/availability`,
					{
						method: 'PATCH',
						token: adminToken,
						body: {
							isActive: true,
						},
					},
				)

				expectStatus(reactivated, 200)

				const availableProduct = await request(
					`/products/${product.id}`,
				)

				expectStatus(availableProduct, 200)

				assert.equal(availableProduct.body.unitAmount, 1999)
			},
		)

		await t.test('16 — Reject webhook without signature', async () => {
			const payload = JSON.stringify(createWebhookEvent())

			const response = await sendWebhook(payload)

			expectStatus(response, 400)
		})

		await t.test(
			'17 — Reject webhook signed with wrong secret',
			async () => {
				const payload = JSON.stringify(createWebhookEvent())

				const response = await sendWebhook(
					payload,
					signedHeader(payload, 'whsec_incorrect_test_secret'),
				)

				expectStatus(response, 400)
			},
		)

		await t.test('18 — Reject tampered webhook payload', async () => {
			const payload = JSON.stringify(createWebhookEvent())

			const signature = signedHeader(payload)

			const modified = `${payload}\n`

			const response = await sendWebhook(modified, signature)

			expectStatus(response, 400)
		})

		await t.test('19 — Reject expired webhook signature', async () => {
			const payload = JSON.stringify(createWebhookEvent())

			const timestamp = Math.floor(Date.now() / 1000) - 600

			const response = await sendWebhook(
				payload,
				signedHeader(payload, WEBHOOK_SECRET, timestamp),
			)

			expectStatus(response, 400)
		})

		await t.test('20 — Reject correctly signed live webhook', async () => {
			const payload = JSON.stringify(
				createWebhookEvent({
					livemode: true,
				}),
			)

			const response = await sendWebhook(payload, signedHeader(payload))

			expectStatus(response, 400)
		})

		await t.test(
			'21 — Accept signed unrelated event without financial side effects',
			async () => {
				const event = createWebhookEvent()

				const payload = JSON.stringify(event)

				const response = await sendWebhook(
					payload,
					signedHeader(payload),
				)

				expectStatus(response, 200)

				assert.equal(response.body.received, true)

				const count = queryDatabase(
					`
            SELECT COUNT(*)
            FROM webhook_events
            WHERE stripe_event_id = :'event_id';
          `,
					{
						event_id: event.id,
					},
				)

				assert.equal(Number(count), 0)

				const existingOrder = await request(`/orders/${order.id}`, {
					token: customerToken,
				})

				expectStatus(existingOrder, 200)

				assert.equal(existingOrder.body.status, 'PENDING')
			},
		)
	},
)
