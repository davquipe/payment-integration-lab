import assert from 'node:assert/strict'

import { spawn, execFileSync } from 'node:child_process'

import { randomBytes } from 'node:crypto'

import { existsSync, readFileSync } from 'node:fs'

import { createServer } from 'node:net'

import { resolve } from 'node:path'

import { fileURLToPath } from 'node:url'

import { parseEnv } from 'node:util'

import { setTimeout as delay } from 'node:timers/promises'

export const ROOT = fileURLToPath(new URL('../../', import.meta.url))

const API_DIRECTORY = resolve(ROOT, 'apps/api')

export const TEST_DATABASE = 'payment_lab_test'
export const TEST_PORT = 3001

export const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`

export const ORIGIN = 'http://localhost:5173'

export const WEBHOOK_SECRET = `whsec_${randomBytes(32).toString('hex')}`

export function createEnvironment() {
	const source = parseEnv(
		readFileSync(resolve(API_DIRECTORY, '.env'), 'utf8'),
	)

	assert.ok(source.DATABASE_URL, 'Missing development DATABASE_URL')

	const databaseUrl = new URL(source.DATABASE_URL)

	assert.ok(
		['localhost', '127.0.0.1'].includes(databaseUrl.hostname),
		'Integration tests require local PostgreSQL',
	)

	assert.equal(
		databaseUrl.pathname,
		'/payment_lab',
		'Unexpected development database',
	)

	databaseUrl.pathname = `/${TEST_DATABASE}`

	databaseUrl.searchParams.set('schema', 'public')

	return {
		...process.env,
		NODE_ENV: 'development',
		PORT: String(TEST_PORT),
		API_PREFIX: 'api',
		CORS_ORIGIN: ORIGIN,
		DATABASE_URL: databaseUrl.toString(),

		JWT_ACCESS_SECRET: randomBytes(32).toString('hex'),

		STRIPE_SECRET_KEY: `sk_test_${randomBytes(48).toString('hex')}`,

		STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,

		STRIPE_RETURN_BASE_URL: `${ORIGIN}/checkout`,
	}
}

export function resolveApiEntry() {
	const candidates = [
		resolve(API_DIRECTORY, 'dist/main.js'),
		resolve(API_DIRECTORY, 'dist/src/main.js'),
	]

	const entry = candidates.find((candidate) => existsSync(candidate))

	assert.ok(entry, 'Compiled API not found. Run pnpm build:api.')

	return entry
}

export async function assertPortAvailable() {
	await new Promise((resolve, reject) => {
		const server = createServer()

		server.once('error', reject)

		server.listen(TEST_PORT, '0.0.0.0', () => {
			server.close((error) => {
				if (error) {
					reject(error)
					return
				}

				resolve()
			})
		})
	})
}

export function queryDatabase(sql, variables = {}) {
	const args = [
		'compose',
		'exec',
		'-T',
		'postgres',
		'psql',
		'-X',
		'-qAt',
		'-U',
		'payment_user',
		'-d',
		TEST_DATABASE,
		'-v',
		'ON_ERROR_STOP=1',
	]

	for (const [key, value] of Object.entries(variables)) {
		args.push('-v', `${key}=${value}`)
	}

	return execFileSync('docker', args, {
		cwd: ROOT,
		input: sql,
		encoding: 'utf8',
		timeout: 15000,
	}).trim()
}

export function prepareDatabase(env) {
	assert.equal(new URL(env.DATABASE_URL).pathname, `/${TEST_DATABASE}`)

	execFileSync(
		'pnpm',
		['--filter', './apps/api', 'exec', 'prisma', 'migrate', 'deploy'],
		{
			cwd: ROOT,
			env,
			stdio: 'inherit',
			timeout: 120000,
		},
	)

	assert.equal(queryDatabase('SELECT current_database();'), TEST_DATABASE)
}

async function waitForApi(child, getStartupError) {
	for (let attempt = 0; attempt < 60; attempt++) {
		const startupError = getStartupError()

		if (startupError) {
			throw startupError
		}

		if (child.exitCode !== null || child.signalCode !== null) {
			throw new Error('Test API exited before becoming ready')
		}

		try {
			const response = await fetch(`${BASE_URL}/health/ready`, {
				signal: AbortSignal.timeout(1000),
			})

			if (response.ok) {
				const body = await response.json()

				if (body.database === 'connected') {
					return
				}
			}
		} catch {
			await delay(500)
			continue
		}

		await delay(500)
	}

	throw new Error('Test API readiness timeout')
}

export async function startTestApi(context) {
	const env = createEnvironment()
	const entry = resolveApiEntry()

	await assertPortAvailable()

	prepareDatabase(env)

	const child = spawn(process.execPath, [entry], {
		cwd: API_DIRECTORY,
		env,
		stdio: 'inherit',
	})

	let startupError = null

	child.once('error', (error) => {
		startupError = error
	})

	const exited = new Promise((resolve) => {
		child.once('exit', resolve)
		child.once('error', resolve)
	})

	context.after(async () => {
		if (child.pid && child.exitCode === null && child.signalCode === null) {
			child.kill('SIGTERM')

			const stopped = await Promise.race([
				exited.then(() => true),
				delay(5000, false, { ref: false }),
			])

			if (!stopped) {
				child.kill('SIGKILL')
				await exited
			}
		}
	})

	await waitForApi(child, () => startupError)
}
