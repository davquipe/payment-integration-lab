import { ShieldCheck } from 'lucide-react'

export function AdminPage() {
	return (
		<section className="container page">
			<ShieldCheck size={40} strokeWidth={1.5} />

			<h1 className="page__title">Administration</h1>

			<p className="page__desc">
				Your administrator account is authorized. The management
				dashboard will be available in the next development phase.
			</p>
		</section>
	)
}
