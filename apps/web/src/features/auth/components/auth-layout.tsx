import type { PropsWithChildren } from 'react'

import { ShieldCheck, PackageCheck, CreditCard } from 'lucide-react'

import './auth-layout.scss'

interface AuthLayoutProps extends PropsWithChildren {
	title: string
	description: string
}

export function AuthLayout({ title, description, children }: AuthLayoutProps) {
	return (
		<section className="container auth">
			<div className="auth__content">
				<div className="auth__heading">
					<h1>{title}</h1>

					<p>{description}</p>
				</div>

				{children}
			</div>

			<aside className="auth__aside">
				<ShieldCheck size={48} strokeWidth={1.25} aria-hidden="true" />

				<h2>Your account. Your essentials.</h2>

				<p>A secure place to manage your purchases and orders.</p>

				<div className="auth__benefits">
					<span>
						<PackageCheck size={20} />
						Manage your orders
					</span>

					<span>
						<CreditCard size={20} />
						Secure Stripe checkout
					</span>

					<span>
						<ShieldCheck size={20} />
						Protected account access
					</span>
				</div>

				<span className="auth__brand">NEXUS.</span>
			</aside>
		</section>
	)
}
