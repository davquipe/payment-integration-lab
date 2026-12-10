import { Navigate, Outlet, useLocation } from 'react-router'

import { useAppSelector } from '../../store/hooks'

import { SessionStatus } from '../../../features/auth/components/session-status'

import { getReturnPath } from '../../../features/auth/utils/auth.utils'

export function GuestRoute() {
	const location = useLocation()

	const status = useAppSelector((state) => state.auth.status)

	if (status === 'checking' || status === 'unavailable') {
		return <SessionStatus />
	}

	if (status === 'authenticated') {
		return <Navigate to={getReturnPath(location.state)} replace />
	}

	return <Outlet />
}
