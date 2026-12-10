import { Link, Navigate, Outlet, useLocation } from 'react-router'

import { useAppSelector } from '../../store/hooks'

import { SessionStatus } from '../../../features/auth/components/session-status'

import type { Role } from '../../../features/auth/types/auth.types'

interface ProtectedRouteProps {
	roles?: readonly Role[]
}

export function ProtectedRoute({ roles }: ProtectedRouteProps) {
	const location = useLocation()

	const { status, user } = useAppSelector((state) => state.auth)

	if (status === 'checking' || status === 'unavailable') {
		return <SessionStatus />
	}

	if (status !== 'authenticated' || !user) {
		return (
			<Navigate
				to="/login"
				replace
				state={{
					from: location.pathname + location.search,
				}}
			/>
		)
	}

	if (roles && !roles.includes(user.role)) {
		return (
			<section className="container page">
				<h1 className="page__title">403 — Access denied</h1>

				<p className="page__desc">
					You do not have permission to access this page.
				</p>

				<div>
					<Link to="/account" className="btn btn--primary">
						Back to account
					</Link>
				</div>
			</section>
		)
	}

	return <Outlet />
}
