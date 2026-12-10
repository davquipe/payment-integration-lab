import { createSlice } from '@reduxjs/toolkit'

import type { PayloadAction } from '@reduxjs/toolkit'

import type { AuthSession, AuthState } from '../types/auth.types'

const initialState: AuthState = {
	user: null,
	accessToken: null,
	status: 'checking',
	sessionVersion: 0,
}

const authSlice = createSlice({
	name: 'auth',

	initialState,

	reducers: {
		sessionStarted(state, action: PayloadAction<AuthSession>) {
			state.user = action.payload.user
			state.accessToken = action.payload.accessToken
			state.status = 'authenticated'
			state.sessionVersion += 1
		},

		sessionRefreshed(state, action: PayloadAction<AuthSession>) {
			state.user = action.payload.user
			state.accessToken = action.payload.accessToken
			state.status = 'authenticated'
		},

		sessionEnded(state) {
			state.user = null
			state.accessToken = null
			state.status = 'anonymous'
			state.sessionVersion += 1
		},

		sessionUnavailable(state) {
			state.status = 'unavailable'
		},
	},
})

export const {
	sessionStarted,
	sessionRefreshed,
	sessionEnded,
	sessionUnavailable,
} = authSlice.actions

export const authReducer = authSlice.reducer
