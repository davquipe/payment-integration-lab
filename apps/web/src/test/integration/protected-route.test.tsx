import { describe, expect, it } from 'vitest'

import { screen } from '@testing-library/react'

import { Route, Routes, useLocation } from 'react-router'

import { ProtectedRoute } from '../../app/router/guards/protected-route'

import {
	sessionStarted,
	sessionEnded,
	sessionUnavailable,
} from '../../features/auth/model/auth-slice'

import { store } from '../../app/store/store'

import { createAuthSession } from '../fixtures'

import { renderApp } from '../render'

function LoginDestination() {
	const location = useLocation()

	return (
		<>
			<h1>Login</h1>

			<output>{location.state?.from}</output>
		</>
	)
}

function AdminRoutes() {
	return (
		<Routes>
			<Route path="/login" element={<LoginDestination />} />

			<Route element={<ProtectedRoute roles={['ADMIN']} />}>
				<Route path="/admin" element={<h1>Admin dashboard</h1>} />
			</Route>
		</Routes>
	)
}

describe('ProtectedRoute', () => {
	it('redirects anonymous users and preserves the return path', async () => {
		store.dispatch(sessionEnded())

		renderApp(<AdminRoutes />, '/admin?tab=orders')

		expect(
			await screen.findByRole('heading', {
				name: 'Login',
			}),
		).toBeInTheDocument()

		expect(screen.getByText('/admin?tab=orders')).toBeInTheDocument()
	})

	it('rejects authenticated customers from admin pages', () => {
		store.dispatch(sessionStarted(createAuthSession('CUSTOMER')))

		renderApp(<AdminRoutes />, '/admin')

		expect(
			screen.getByRole('heading', {
				name: '403 — Access denied',
			}),
		).toBeInTheDocument()

		expect(
			screen.queryByRole('heading', {
				name: 'Admin dashboard',
			}),
		).not.toBeInTheDocument()
	})

	it('allows authenticated administrators', () => {
		store.dispatch(sessionStarted(createAuthSession('ADMIN')))

		renderApp(<AdminRoutes />, '/admin')

		expect(
			screen.getByRole('heading', {
				name: 'Admin dashboard',
			}),
		).toBeInTheDocument()
	})

	it('blocks protected content when session verification is unavailable', () => {
		store.dispatch(sessionUnavailable())

		renderApp(<AdminRoutes />, '/admin')

		expect(
			screen.getByRole('heading', {
				name: 'Unable to verify your session',
			}),
		).toBeInTheDocument()

		expect(
			screen.queryByRole('heading', {
				name: 'Admin dashboard',
			}),
		).not.toBeInTheDocument()
	})
})
