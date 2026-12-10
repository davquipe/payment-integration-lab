import { Activity, ShieldCheck, UserRound } from 'lucide-react'

import { Link, NavLink, Outlet } from 'react-router'

import { useAppSelector } from '../../app/store/hooks'

import './storefront-layout.scss'

export function StorefrontLayout() {
	const { status, user } = useAppSelector((state) => state.auth)

	const authenticated = status === 'authenticated' && Boolean(user)

	return (
		<div className="storefront">
			<header className="storefront__header">
				<div className="container storefront__nav">
					<Link
						to="/"
						className="storefront__logo"
						aria-label="Nexus home">
						NEXUS.
					</Link>

					<nav
						className="storefront__links"
						aria-label="Main navigation">
						<NavLink to="/" end>
							Shop
						</NavLink>

						<NavLink to="/status" aria-label="System status">
							<Activity size={16} />

							<span className="storefront__status-label">
								System status
							</span>
						</NavLink>

						{status === 'checking' ? (
							<span
								className="storefront__session"
								role="status"
								aria-label="Checking session">
								<UserRound size={18} />
							</span>
						) : (
							<NavLink to={authenticated ? '/account' : '/login'}>
								<UserRound size={18} />

								{authenticated ? 'Account' : 'Sign in'}
							</NavLink>
						)}
					</nav>
				</div>
			</header>

			<main className="storefront__main">
				<Outlet />
			</main>

			<footer className="storefront__footer">
				<div className="container storefront__foot">
					<div className="storefront__brand">
						<span className="storefront__logo">NEXUS.</span>

						<p>Technology for everyday life.</p>
					</div>

					<div className="storefront__secure">
						<ShieldCheck size={20} />

						<span>Secure payments powered by Stripe</span>
					</div>

					<span className="storefront__copyright">
						© {new Date().getFullYear()} Nexus. Payment Integration
						Lab.
					</span>
				</div>
			</footer>
		</div>
	)
}
