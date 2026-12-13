import test from 'node:test'

import assert from 'node:assert/strict'

import { createHmac, randomUUID } from 'node:crypto'

import { dirname, resolve } from 'node:path'

import { pathToFileURL } from 'node:url'

import { resolveApiEntry } from './helpers/test-environment.mjs'

import { startFinancialTestApp } from './helpers/financial-test-app.mjs'

import { request, expectStatus } from './helpers/http-client.mjs'

const RUN_ID = randomUUID()

const PASSWORD = `Security-${RUN_ID}!`

const ACCOUNT = {
	name: 'Security Test Customer',
	email: `security-${RUN_ID}@example.com`,
	password: PASSWORD,
}

const OTHER_ACCOUNT = {
	name: 'Security Other Customer',
	email: `security-other-${RUN_ID}@example.com`,
	password: PASSWORD,
}

async function register(account) {
	const response = await request('/auth/register', {
		method: 'POST',
		body: account,
	})

	expectStatus(response, [200, 201])
}

async function login(email, password = PASSWORD) {
	return request('/auth/login', {
		method: 'POST',
		body: {
			email,
			password,
		},
	})
}

function decodePayload(token) {
	const parts = token.split('.')

	assert.equal(parts.length, 3)

	return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
}

function signToken(payload) {
	const secret = process.env.JWT_ACCESS_SECRET

	assert.ok(secret)

	const header = Buffer.from(
		JSON.stringify({
			alg: 'HS256',
			typ: 'JWT',
		}),
	).toString('base64url')

	const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
		'base64url',
	)

	const unsigned = `${header}.${encodedPayload}`

	const signature = createHmac('sha256', secret)
		.update(unsigned)
		.digest('base64url')

	return `${unsigned}.${signature}`
}

async function loadEnvironmentValidator() {
	const directory = dirname(resolveApiEntry())

	const module = await import(
		pathToFileURL(resolve(directory, 'config/env.validation.js')).href
	)

	return module.validateEnvironment
}

test(
	'NEXUS authentication security suite',
	{ timeout: 240000 },

	async (t) => {
		await startFinancialTestApp(t)

		await register(ACCOUNT)

		await register(OTHER_ACCOUNT)

		let accessToken

		await t.test(
			'A01 — Existing and unknown accounts return identical authentication errors',
			async () => {
				const existing = await login(
					ACCOUNT.email,
					'IncorrectPassword123!',
				)

				const unknown = await login(
					`unknown-${RUN_ID}@example.com`,
					'IncorrectPassword123!',
				)

				expectStatus(existing, 401)

				expectStatus(unknown, 401)

				assert.deepEqual(existing.body, unknown.body)

				assert.equal(existing.body.message, 'Invalid credentials')
			},
		)

		await t.test(
			'A02 — Account limit rejects the sixth login attempt',
			async () => {
				for (let index = 0; index < 4; index++) {
					const response = await login(
						ACCOUNT.email.toUpperCase(),
						'IncorrectPassword123!',
					)

					expectStatus(response, 401)
				}

				const blocked = await login(ACCOUNT.email, PASSWORD)

				expectStatus(blocked, 429)

				assert.equal(
					blocked.body.message,
					'Too many login attempts. Try again later.',
				)
			},
		)

		await t.test(
			'A03 — Account throttling does not block unrelated accounts',
			async () => {
				const response = await login(OTHER_ACCOUNT.email, PASSWORD)

				expectStatus(response, 200)

				assert.equal(response.body.user.email, OTHER_ACCOUNT.email)

				assert.equal(typeof response.body.accessToken, 'string')

				accessToken = response.body.accessToken
			},
		)

		await t.test(
			'A04 — Valid access token authenticates its active session',
			async () => {
				assert.ok(accessToken)

				const response = await request('/auth/me', {
					token: accessToken,
				})

				expectStatus(response, 200)

				assert.equal(response.body.email, OTHER_ACCOUNT.email)

				const payload = decodePayload(accessToken)

				assert.equal(payload.exp - payload.iat, 900)
			},
		)

		await t.test(
			'A05 — Reject signed tokens missing required temporal claims',
			async () => {
				const original = decodePayload(accessToken)

				for (const claim of ['iat', 'exp']) {
					const payload = {
						...original,
					}

					delete payload[claim]

					const response = await request('/auth/me', {
						token: signToken(payload),
					})

					expectStatus(response, 401)
				}
			},
		)

		await t.test(
			'A06 — Reject expired or excessively long access tokens',
			async () => {
				const original = decodePayload(accessToken)

				const now = Math.floor(Date.now() / 1000)

				const variants = [
					{
						iat: now - 901,
						exp: now - 1,
					},
					{
						iat: now,
						exp: now + 3600,
					},
					{
						iat: now + 60,
						exp: now + 960,
					},
				]

				for (const changes of variants) {
					const token = signToken({
						...original,
						...changes,
					})

					const response = await request('/auth/me', { token })

					expectStatus(response, 401)
				}
			},
		)

		await t.test(
			'A07 — Reject incorrect JWT issuer or audience',
			async () => {
				const original = decodePayload(accessToken)

				const variants = [
					{
						iss: 'untrusted-api',
					},
					{
						aud: 'untrusted-client',
					},
				]

				for (const changes of variants) {
					const response = await request('/auth/me', {
						token: signToken({
							...original,
							...changes,
						}),
					})

					expectStatus(response, 401)
				}
			},
		)

		await t.test(
			'A08 — Environment validation does not expose invalid secrets',
			async () => {
				const validateEnvironment = await loadEnvironmentValidator()

				const invalidSecret = `invalid-secret-${RUN_ID}`

				assert.throws(
					() => {
						validateEnvironment({
							...process.env,
							JWT_ACCESS_SECRET: invalidSecret,
						})
					},
					(error) => {
						assert.ok(error instanceof Error)

						assert.ok(error.message.includes('JWT_ACCESS_SECRET'))

						assert.ok(!error.message.includes(invalidSecret))

						return true
					},
				)
			},
		)

		await t.test('A09 — Production requires HTTPS', async () => {
			const validateEnvironment = await loadEnvironmentValidator()

			assert.throws(() => {
				validateEnvironment({
					...process.env,
					NODE_ENV: 'production',
					CORS_ORIGIN: 'http://nexus.example.com',
					STRIPE_RETURN_BASE_URL: 'http://nexus.example.com/checkout',
				})
			}, /Production requires an HTTPS/)
		})

		await t.test(
			'A10 — Stripe redirects must use the configured frontend origin',
			async () => {
				const validateEnvironment = await loadEnvironmentValidator()

				assert.throws(() => {
					validateEnvironment({
						...process.env,
						STRIPE_RETURN_BASE_URL:
							'https://untrusted.example/checkout',
					})
				}, /Stripe return URL must match/)
			},
		)

		await t.test(
			'A11 — Accept valid sandbox production configuration',
			async () => {
				const validateEnvironment = await loadEnvironmentValidator()

				const validated = validateEnvironment({
					...process.env,
					NODE_ENV: 'production',
					CORS_ORIGIN: 'https://nexus.example.com',
					STRIPE_RETURN_BASE_URL:
						'https://nexus.example.com/checkout',
				})

				assert.equal(validated.NODE_ENV, 'production')

				assert.equal(validated.CORS_ORIGIN, 'https://nexus.example.com')

				assert.equal(typeof validated.PORT, 'number')
			},
		)
	},
)
