import '@testing-library/jest-dom/vitest'

import { beforeAll, beforeEach, afterEach, afterAll, vi } from 'vitest'

import { cleanup } from '@testing-library/react'

import { server } from './server'

import { store } from '../app/store/store'

import { baseApi } from '../shared/api/base-api'

import { sessionEnded } from '../features/auth/model/auth-slice'

import { clearCart } from '../features/cart/model/cart-slice'

vi.mock('../shared/config/env', () => ({
	env: {
		apiBaseUrl: 'http://localhost:5173/api',
	},
}))

beforeAll(() => {
	server.listen({
		onUnhandledFrame: 'error',
	})
})

beforeEach(() => {
	localStorage.clear()
	sessionStorage.clear()
})

afterEach(async () => {
	cleanup()

	await Promise.all([
		...store.dispatch(baseApi.util.getRunningQueriesThunk()),

		...store.dispatch(baseApi.util.getRunningMutationsThunk()),
	])

	store.dispatch(sessionEnded())
	store.dispatch(clearCart())
	store.dispatch(baseApi.util.resetApiState())

	server.resetHandlers()

	localStorage.clear()
	sessionStorage.clear()

	vi.restoreAllMocks()
})

afterAll(() => {
	server.close()
})
