import { Link, NavLink, Outlet } from 'react-router'

import {
	LayoutDashboard,
	ShoppingBag,
	UserRound,
	ShieldCheck,
	ArrowUpRight,
	Package,
	ClipboardList,
} from 'lucide-react'

import { useAppSelector } from '../../app/store/hooks'

import './admin-layout.scss'

export function AdminLayout() {
	const user = useAppSelector((state) => state.auth.user)

	return (
		<div className="admin">
			<aside className="admin__sidebar">
				<Link to="/admin" className="admin__brand">
					NEXUS.
					<span>ADMIN CONSOLE</span>
				</Link>

				<nav className="admin__nav" aria-label="Admin navigation">
					<span className="admin__label">Workspace</span>

					<NavLink to="/admin" end>
						<LayoutDashboard size={19} />
						Overview
					</NavLink>

					<NavLink to="/admin/products">
						<Package size={19} />
						Products
					</NavLink>

					<NavLink to="/admin/orders">
						<ClipboardList size={19} />
						Orders
					</NavLink>

					<span className="admin__label">Account</span>

					<Link to="/products">
						<ShoppingBag size={19} />
						Storefront
						<ArrowUpRight size={14} />
					</Link>

					<Link to="/account">
						<UserRound size={19} />
						My account
					</Link>
				</nav>

				<div className="admin__profile">
					<div className="admin__avatar">
						<ShieldCheck size={21} />
					</div>

					<div>
						<strong>{user?.name}</strong>
						<span>Administrator</span>
					</div>
				</div>
			</aside>

			<div className="admin__main">
				<header className="admin__header">
					<strong>Administration</strong>

					<span className="admin__environment">Sandbox</span>
				</header>

				<main className="admin__content">
					<Outlet />
				</main>
			</div>
		</div>
	)
}
