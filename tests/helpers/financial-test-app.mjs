import assert from 'node:assert/strict'

import { createRequire } from 'node:module'

import { dirname, resolve } from 'node:path'

import { pathToFileURL } from 'node:url'

import {
	ROOT,
	BASE_URL,
	TEST_PORT,
	TEST_DATABASE,
	createEnvironment,
	resolveApiEntry,
	assertPortAvailable,
	prepareDatabase,
} from './test-environment.mjs'

import { createFakeStripe } from './fake-stripe.mjs'

const require = createRequire(resolve(ROOT, 'apps/api/package.json'))

export async function startFinancialTestApp(t) {
	const env = createEnvironment()

	assert.equal(new URL(env.DATABASE_URL).pathname, `/${TEST_DATABASE}`)

	await assertPortAvailable()

	prepareDatabase(env)

	Object.assign(process.env, env)

	const { Test } = require('@nestjs/testing')

	const buildDirectory = dirname(resolveApiEntry())

	const { AppModule } = await import(
		pathToFileURL(resolve(buildDirectory, 'app.module.js')).href
	)

	const { StripeService } = await import(
		pathToFileURL(
			resolve(buildDirectory, 'modules/payments/stripe.service.js'),
		).href
	)

	const { configureHttp } = await import(
		pathToFileURL(resolve(buildDirectory, 'config/http.config.js')).href
	)

	const stripe = createFakeStripe()

	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	})
		.overrideProvider(StripeService)
		.useValue(stripe.provider)
		.compile()

	const app = moduleRef.createNestApplication({
		rawBody: true,
	})

	t.after(async () => {
		await app.close()
	})

	configureHttp(app)

	await app.listen(TEST_PORT, '127.0.0.1')

	const response = await fetch(`${BASE_URL}/health/ready`, {
		signal: AbortSignal.timeout(5000),
	})

	assert.equal(response.status, 200)

	const body = await response.json()

	assert.equal(body.database, 'connected')

	return stripe
}
