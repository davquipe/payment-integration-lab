import type { AuthSession, AuthUser } from '../types/auth.types'

export function isAuthUser(value: unknown): value is AuthUser {
	if (typeof value !== 'object' || value === null) {
		return false
	}

	const user = value as Record<string, unknown>

	return (
		typeof user.id === 'string' &&
		typeof user.name === 'string' &&
		typeof user.email === 'string' &&
		typeof user.createdAt === 'string' &&
		(user.role === 'CUSTOMER' || user.role === 'ADMIN')
	)
}

export function isAuthSession(value: unknown): value is AuthSession {
	if (typeof value !== 'object' || value === null) {
		return false
	}

	const session = value as Record<string, unknown>

	return (
		typeof session.accessToken === 'string' &&
		session.accessToken.length > 0 &&
		session.tokenType === 'Bearer' &&
		typeof session.expiresIn === 'number' &&
		Number.isInteger(session.expiresIn) &&
		session.expiresIn > 0 &&
		isAuthUser(session.user)
	)
}

export function getAuthError(error: unknown): string {
	if (typeof error === 'object' && error !== null && 'status' in error) {
		switch (error.status) {
			case 400:
				return 'Please verify the submitted information.'

			case 401:
				return 'Invalid credentials or expired session.'

			case 403:
				return 'This operation is not permitted.'

			case 409:
				return 'Unable to complete the request with these details.'

			case 429:
				return 'Too many requests. Try again later.'

			case 'FETCH_ERROR':
			case 'TIMEOUT_ERROR':
			case 503:
				return 'The server is temporarily unavailable.'
		}
	}

	return 'Something went wrong. Please try again.'
}

export function getReturnPath(state: unknown): string {
	if (typeof state !== 'object' || state === null || !('from' in state)) {
		return '/account'
	}

	const path = state.from

	if (
		typeof path !== 'string' ||
		!path.startsWith('/') ||
		path.startsWith('//') ||
		path.includes('\\')
	) {
		return '/account'
	}

	return path
}
