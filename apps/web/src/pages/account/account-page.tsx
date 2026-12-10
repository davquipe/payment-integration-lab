import { useState } from 'react'

import { Link } from 'react-router'

import { LogOut, RefreshCw, ShieldCheck, UserRound } from 'lucide-react'

import { useAppSelector } from '../../app/store/hooks'

import {
	useGetMeQuery,
	useLogoutMutation,
} from '../../features/auth/api/auth-api'

import { getAuthError } from '../../features/auth/utils/auth.utils'

import './account-page.scss'

export function AccountPage() {
	const sessionUser = useAppSelector((state) => state.auth.user)

	const profile = useGetMeQuery()

	const [logout, { isLoading }] = useLogoutMutation()

	const [logoutError, setLogoutError] = useState<string | null>(null)

	const user = profile.data ?? sessionUser

	async function handleLogout(): Promise<void> {
		setLogoutError(null)

		try {
			await logout().unwrap()
		} catch (error: unknown) {
			setLogoutError(getAuthError(error))
		}
	}

	if (!user) {
		return null
	}

	return (
		<section className="container page account">
			<div className="account__heading">
				<h1 className="page__title">My account</h1>

				<p className="page__desc">Manage your personal information.</p>
			</div>

			<article className="account__card">
				<div className="account__profile">
					<div className="account__avatar">
						<UserRound size={32} />
					</div>

					<div>
						<h2>{user.name}</h2>
						<p>{user.email}</p>
					</div>
				</div>

				<dl className="account__details">
					<Link to="/orders" className="btn btn--primary">
						My orders
					</Link>
					<div>
						<dt>Account role</dt>
						<dd>{user.role}</dd>
					</div>

					<div>
						<dt>Member since</dt>
						<dd>{new Date(user.createdAt).toLocaleDateString()}</dd>
					</div>

					<div>
						<dt>Session</dt>
						<dd>Authenticated</dd>
					</div>
				</dl>

				{profile.isError && (
					<p className="account__error" role="alert">
						Unable to refresh account information.
					</p>
				)}

				<div className="account__actions">
					<button
						type="button"
						className="btn btn--secondary"
						disabled={profile.isFetching || isLoading}
						onClick={() => {
							void profile.refetch()
						}}>
						<RefreshCw size={16} />

						{profile.isFetching
							? 'Refreshing...'
							: 'Refresh profile'}
					</button>

					<button
						type="button"
						className="btn btn--secondary"
						disabled={isLoading}
						onClick={() => {
							void handleLogout()
						}}>
						<LogOut size={16} />

						{isLoading ? 'Signing out...' : 'Sign out'}
					</button>
				</div>

				{logoutError && (
					<p className="account__error" role="alert">
						{logoutError}
					</p>
				)}
			</article>

			{sessionUser?.role === 'ADMIN' && (
				<div>
					<Link to="/admin" className="btn btn--primary">
						<ShieldCheck size={18} />
						Administration
					</Link>
				</div>
			)}
		</section>
	)
}
