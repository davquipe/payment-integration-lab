import { baseApi } from '../../../shared/api/base-api'

import type {
	AuthUser,
	LoginCredentials,
	RegisterCredentials,
} from '../types/auth.types'

export const authApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		login: builder.mutation<AuthUser, LoginCredentials>({
			query: (credentials) => ({
				url: '/auth/login',
				method: 'POST',
				body: credentials,
			}),
		}),

		register: builder.mutation<AuthUser, RegisterCredentials>({
			query: (credentials) => ({
				url: '/auth/register',
				method: 'POST',
				body: credentials,
			}),
		}),

		restoreSession: builder.mutation<AuthUser, void>({
			query: () => ({
				url: '/auth/refresh',
				method: 'POST',
			}),
		}),

		logout: builder.mutation<void, void>({
			query: () => ({
				url: '/auth/logout',
				method: 'POST',
			}),
		}),

		getMe: builder.query<AuthUser, void>({
			query: () => '/auth/me',
			providesTags: ['Auth'],
		}),
	}),
})

export const {
	useLoginMutation,
	useRegisterMutation,
	useRestoreSessionMutation,
	useLogoutMutation,
	useGetMeQuery,
} = authApi
