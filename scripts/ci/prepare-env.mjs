import { randomBytes } from 'node:crypto'

import { writeFileSync } from 'node:fs'

import { resolve } from 'node:path'

import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))

if (process.env.GITHUB_ACTIONS !== 'true') {
	throw new Error('This script must only run inside GitHub Actions')
}

const database = {
	user: 'payment_user',
	password: randomBytes(24).toString('hex'),
	name: 'payment_lab',
	port: 5432,
}

const origin = 'http://localhost:5173'

const rootEnvironment = {
	POSTGRES_USER: database.user,
	POSTGRES_PASSWORD: database.password,
	POSTGRES_DB: database.name,
	POSTGRES_PORT: database.port,
}

const apiEnvironment = {
	NODE_ENV: 'development',

	PORT: 3000,

	API_PREFIX: 'api',

	CORS_ORIGIN: origin,

	DATABASE_URL:
		`postgresql://${database.user}:${database.password}` +
		`@127.0.0.1:${database.port}/${database.name}?schema=public`,

	JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),

	STRIPE_SECRET_KEY: `sk_test_${randomBytes(48).toString('hex')}`,

	STRIPE_RETURN_BASE_URL: `${origin}/checkout`,

	STRIPE_WEBHOOK_SECRET: `whsec_${randomBytes(32).toString('hex')}`,
}

const webEnvironment = {
	VITE_API_BASE_URL: '/api',
}

function writeEnvironment(path, values) {
	const content = Object.entries(values)
		.map(([key, value]) => `${key}=${value}`)
		.join('\n')

	writeFileSync(resolve(ROOT, path), `${content}\n`, {
		encoding: 'utf8',
		mode: 0o600,
		flag: 'wx',
	})
}

writeEnvironment('.env', rootEnvironment)

writeEnvironment('apps/api/.env', apiEnvironment)

writeEnvironment('apps/web/.env', webEnvironment)

console.log('Isolated CI environment initialized successfully.')
