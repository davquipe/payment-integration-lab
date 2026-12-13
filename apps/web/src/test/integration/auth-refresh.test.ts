import { describe, expect, it } from 'vitest'

import { delay, http, HttpResponse } from 'msw'

import { store } from '../../app/store/store'

import { authApi } from '../../features/auth/api/auth-api'

import { ordersApi } from '../../features/orders/api/orders-api'

import { sessionStarted } from '../../features/auth/model/auth-slice'

import { createAuthSession, createOrder, IDS } from '../fixtures'

import { API_URL, server } from '../server'

describe('RTK Query authentication recovery', () => {
	it('refreshes concurrent unauthorized requests only once', async () => {
		const expired = createAuthSession('CUSTOMER', 'expired-token')

		const refreshed = createAuthSession('CUSTOMER', 'refreshed-token')

		let refreshRequests = 0

		let unauthorizedRequests = 0

		let authorizedRequests = 0

		store.dispatch(sessionStarted(expired))

		const sessionVersion = store.getState().auth.sessionVersion

		function protectedResponse(request: Request, body: object) {
			const authorization = request.headers.get('authorization')

			if (authorization === 'Bearer refreshed-token') {
				authorizedRequests++

				return HttpResponse.json(body)
			}

			unauthorizedRequests++

			return HttpResponse.json(
				{ message: 'Unauthorized' },
				{ status: 401 },
			)
		}

		server.use(
			http.get(`${API_URL}/auth/me`, ({ request }) =>
				protectedResponse(request, refreshed.user),
			),

			http.get(`${API_URL}/orders/${IDS.order}`, ({ request }) =>
				protectedResponse(request, createOrder()),
			),

			http.post(`${API_URL}/auth/refresh`, async () => {
				refreshRequests++

				await delay(100)

				return HttpResponse.json(refreshed)
			}),
		)

		const profile = store.dispatch(
			authApi.endpoints.getMe.initiate(undefined, { subscribe: false }),
		)

		const order = store.dispatch(
			ordersApi.endpoints.getOrder.initiate(IDS.order, {
				subscribe: false,
			}),
		)

		const [profileResult, orderResult] = await Promise.all([
			profile.unwrap(),
			order.unwrap(),
		])

		expect(profileResult).toEqual(refreshed.user)

		expect(orderResult.id).toBe(IDS.order)

		expect(unauthorizedRequests).toBe(2)

		expect(refreshRequests).toBe(1)

		expect(authorizedRequests).toBe(2)

		expect(store.getState().auth.accessToken).toBe('refreshed-token')

		expect(store.getState().auth.sessionVersion).toBe(sessionVersion)
	})

	it('terminates the session when refresh is unauthorized', async () => {
		store.dispatch(
			sessionStarted(createAuthSession('CUSTOMER', 'expired-token')),
		)

		server.use(
			http.get(`${API_URL}/auth/me`, () =>
				HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
			),

			http.post(`${API_URL}/auth/refresh`, () =>
				HttpResponse.json(
					{ message: 'Session expired' },
					{ status: 401 },
				),
			),
		)

		const request = store.dispatch(
			authApi.endpoints.getMe.initiate(undefined, { subscribe: false }),
		)

		await expect(request.unwrap()).rejects.toBeDefined()

		expect(store.getState().auth).toMatchObject({
			status: 'anonymous',
			user: null,
			accessToken: null,
		})
	})

	it('rejects refresh responses belonging to another user', async () => {
		const original = createAuthSession()

		store.dispatch(sessionStarted(original))

		server.use(
			http.get(`${API_URL}/auth/me`, () =>
				HttpResponse.json({ message: 'Unauthorized' }, { status: 401 }),
			),

			http.post(`${API_URL}/auth/refresh`, () =>
				HttpResponse.json({
					...createAuthSession('CUSTOMER', 'foreign-token'),

					user: {
						...original.user,
						id: IDS.other,
					},
				}),
			),
		)

		const request = store.dispatch(
			authApi.endpoints.getMe.initiate(undefined, { subscribe: false }),
		)

		await expect(request.unwrap()).rejects.toBeDefined()

		expect(store.getState().auth).toMatchObject({
			status: 'anonymous',
			user: null,
			accessToken: null,
		})
	})
})
