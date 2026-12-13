import { randomBytes } from 'node:crypto'

import { writeFileSync } from 'node:fs'

import { fileURLToPath } from 'node:url'

const destination = fileURLToPath(new URL('../../.env.deploy', import.meta.url))

const randomHex = (bytes) => randomBytes(bytes).toString('hex')

const environment = {
	DEPLOY_NODE_ENV: 'development',

	DEPLOY_WEB_PORT: 18080,

	DEPLOY_ORIGIN: 'http://localhost:18080',

	DEPLOY_DB_PASSWORD: randomHex(32),

	JWT_ACCESS_SECRET: randomHex(32),

	STRIPE_SECRET_KEY: `sk_test_${randomHex(48)}`,

	STRIPE_WEBHOOK_SECRET: `whsec_${randomHex(32)}`,
}

const content = Object.entries(environment)
	.map(([key, value]) => `${key}=${value}`)
	.join('\n')

writeFileSync(destination, `${content}\n`, {
	encoding: 'utf8',
	mode: 0o600,
	flag: 'wx',
})

console.log('Deployment environment created successfully.')
