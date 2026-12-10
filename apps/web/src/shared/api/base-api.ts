import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

import type {
	BaseQueryFn,
	FetchArgs,
	FetchBaseQueryError,
} from '@reduxjs/toolkit/query'

import { Mutex } from 'async-mutex'

import { env } from '../config/env'

import {
	sessionStarted,
	sessionRefreshed,
	sessionEnded,
	sessionUnavailable,
} from '../../features/auth/model/auth-slice'

import type { AuthState } from '../../features/auth/types/auth.types'

import { isAuthSession } from '../../features/auth/utils/auth.utils'

const mutex = new Mutex()

function getAuth(state: unknown): AuthState {
	return (state as { auth: AuthState }).auth
}

const rawBaseQuery = fetchBaseQuery({
	baseUrl: env.apiBaseUrl,
	credentials: 'same-origin',
	timeout: 15000,

	prepareHeaders: (headers, { getState }) => {
		const token = getAuth(getState()).accessToken

		if (token) {
			headers.set('Authorization', `Bearer ${token}`)
		}

		return headers
	},
})

const invalidSessionResponse: FetchBaseQueryError = {
	status: 'CUSTOM_ERROR',
	error: 'Invalid session response',
}

const staleRequest: FetchBaseQueryError = {
	status: 'CUSTOM_ERROR',
	error: 'Session changed during request',
}

const baseQueryWithReauth: BaseQueryFn<
	string | FetchArgs,
	unknown,
	FetchBaseQueryError
> = async (args, api, extraOptions) => {
	if (api.endpoint === 'login' || api.endpoint === 'restoreSession') {
		return mutex.runExclusive(async () => {
			const result = await rawBaseQuery(args, api, extraOptions)

			if (isAuthSession(result.data)) {
				api.dispatch(sessionStarted(result.data))

				return {
					data: result.data.user,
				}
			}

			if (api.endpoint === 'restoreSession') {
				if (result.error?.status === 401) {
					api.dispatch(sessionEnded())
					api.dispatch(baseApi.util.resetApiState())
				} else {
					api.dispatch(sessionUnavailable())
				}
			}

			return {
				error: result.error ?? invalidSessionResponse,
			}
		})
	}

	if (api.endpoint === 'logout') {
		return mutex.runExclusive(async () => {
			const result = await rawBaseQuery(args, api, extraOptions)

			if (!result.error) {
				api.dispatch(sessionEnded())
				api.dispatch(baseApi.util.resetApiState())
			}

			return result
		})
	}

	if (api.endpoint === 'register') {
		return rawBaseQuery(args, api, extraOptions)
	}

	await mutex.waitForUnlock()

	const initialAuth = getAuth(api.getState())

	const result = await rawBaseQuery(args, api, extraOptions)

	if (getAuth(api.getState()).sessionVersion !== initialAuth.sessionVersion) {
		return { error: staleRequest }
	}

	if (result.error?.status !== 401 || !initialAuth.accessToken) {
		return result
	}

	return mutex.runExclusive(async () => {
		const currentAuth = getAuth(api.getState())

		if (currentAuth.sessionVersion !== initialAuth.sessionVersion) {
			return { error: staleRequest }
		}

		if (currentAuth.accessToken === initialAuth.accessToken) {
			const refresh = await rawBaseQuery(
				{
					url: '/auth/refresh',
					method: 'POST',
				},
				api,
				extraOptions,
			)

			if (isAuthSession(refresh.data)) {
				if (refresh.data.user.id !== currentAuth.user?.id) {
					api.dispatch(sessionEnded())
					api.dispatch(baseApi.util.resetApiState())

					return { error: staleRequest }
				}

				api.dispatch(sessionRefreshed(refresh.data))
			} else {
				if (refresh.error?.status === 401) {
					api.dispatch(sessionEnded())
					api.dispatch(baseApi.util.resetApiState())
				}

				return {
					error: refresh.error ?? invalidSessionResponse,
				}
			}
		}

		return rawBaseQuery(args, api, extraOptions)
	})
}

export const baseApi = createApi({
	reducerPath: 'api',

	baseQuery: baseQueryWithReauth,

	tagTypes: ['Health', 'Auth', 'Product', 'Order', 'Payment', 'Refund'],

	endpoints: () => ({}),

	refetchOnReconnect: true,
})
