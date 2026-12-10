export type Role = 'CUSTOMER' | 'ADMIN'

export interface AuthUser {
	id: string
	name: string
	email: string
	role: Role
	createdAt: string
}

export interface LoginCredentials {
	email: string
	password: string
}

export interface RegisterCredentials extends LoginCredentials {
	name: string
}

export interface AuthSession {
	accessToken: string
	tokenType: 'Bearer'
	expiresIn: number
	user: AuthUser
}

export type AuthStatus =
	| 'checking'
	| 'authenticated'
	| 'anonymous'
	| 'unavailable'

export interface AuthState {
	user: AuthUser | null
	accessToken: string | null
	status: AuthStatus
	sessionVersion: number
}
