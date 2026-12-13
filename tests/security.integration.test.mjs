import test from 'node:test'

import assert from 'node:assert/strict'

import { BASE_URL, ORIGIN, startTestApi } from './helpers/test-environment.mjs'

function sendRequest(path, options = {}) {
	return fetch(`${BASE_URL}${path}`, {
		...options,
		headers: {
			Accept: 'application/json',
			Origin: ORIGIN,
			...options.headers,
		},
		redirect: 'error',
		signal: AbortSignal.timeout(15000),
	})
}

function invalidLogin(headers = {}) {
	return sendRequest('/auth/login', {
		method: 'POST',

		headers: {
			'Content-Type': 'application/json',
			...headers,
		},

		body: JSON.stringify({}),
	})
}

test(
	'NEXUS security integration suite',
	{ timeout: 240000 },

	async (t) => {
		await startTestApi(t)

		await t.test('S01 — Security headers are present', async () => {
			const response = await sendRequest('/health')

			assert.equal(response.status, 200)

			assert.equal(
				response.headers.get('x-content-type-options'),
				'nosniff',
			)

			assert.equal(response.headers.get('x-frame-options'), 'DENY')

			assert.equal(response.headers.get('referrer-policy'), 'no-referrer')

			assert.ok(response.headers.has('content-security-policy'))

			await response.text()
		})

		await t.test('S02 — Server technology header is removed', async () => {
			const response = await sendRequest('/health')

			assert.equal(response.status, 200)

			assert.equal(response.headers.has('x-powered-by'), false)

			await response.text()
		})

		await t.test(
			'S03 — HSTS is not enabled in local development',
			async () => {
				const response = await sendRequest('/health')

				assert.equal(
					response.headers.has('strict-transport-security'),
					false,
				)

				const policy = response.headers.get('content-security-policy')

				assert.ok(policy)

				assert.ok(!policy.includes('upgrade-insecure-requests'))

				await response.text()
			},
		)

		await t.test('S04 — CORS allows the configured frontend', async () => {
			const response = await sendRequest('/health')

			assert.equal(response.status, 200)

			assert.equal(
				response.headers.get('access-control-allow-origin'),
				ORIGIN,
			)

			await response.text()
		})

		await t.test(
			'S05 — CORS does not authorize foreign origins',
			async () => {
				const foreignOrigin = 'https://untrusted.example'

				const response = await sendRequest('/health', {
					headers: {
						Origin: foreignOrigin,
					},
				})

				const allowedOrigin = response.headers.get(
					'access-control-allow-origin',
				)

				assert.notEqual(allowedOrigin, foreignOrigin)

				assert.notEqual(allowedOrigin, '*')

				await response.text()
			},
		)

		await t.test(
			'S06 — Authentication rejects untrusted origins',
			async () => {
				const response = await sendRequest('/auth/register', {
					method: 'POST',

					headers: {
						Origin: 'https://untrusted.example',
						'Content-Type': 'application/json',
					},

					body: JSON.stringify({}),
				})

				assert.equal(response.status, 403)

				await response.text()
			},
		)

		await t.test(
			'S07 — Login rate limit rejects excessive requests',
			async () => {
				for (let index = 0; index < 10; index++) {
					const response = await invalidLogin()

					assert.equal(
						response.status,
						400,
						`Unexpected status on request ${index + 1}`,
					)

					await response.text()
				}

				const blocked = await invalidLogin()

				assert.equal(blocked.status, 429)

				assert.ok(blocked.headers.has('retry-after'))

				const retryAfter = Number(blocked.headers.get('retry-after'))

				assert.ok(retryAfter > 0)

				await blocked.text()
			},
		)

		await t.test(
			'S08 — Forwarded IP headers cannot bypass rate limiting',
			async () => {
				const response = await invalidLogin({
					'X-Forwarded-For': '203.0.113.10',
				})

				assert.equal(response.status, 429)

				await response.text()
			},
		)

		await t.test(
			'S09 — Login throttling does not block unrelated endpoints',
			async () => {
				const response = await sendRequest('/health')

				assert.equal(response.status, 200)

				await response.text()
			},
		)

		await t.test(
			'S10 — Webhook exemption preserves signature validation',
			async () => {
				const response = await sendRequest('/webhooks/stripe', {
					method: 'POST',

					headers: {
						'Content-Type': 'application/json',
					},

					body: JSON.stringify({
						id: 'evt_security_test',
						type: 'checkout.session.completed',
					}),
				})

				assert.equal(response.status, 400)

				assert.equal(response.headers.has('x-ratelimit-limit'), false)

				await response.text()
			},
		)
	},
)
