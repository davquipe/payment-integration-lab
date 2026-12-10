import { Link } from 'react-router'

export function NotFoundPage() {
	return (
		<section className="container page">
			<h1 className="page__title">404 — Page not found</h1>

			<p className="page__desc">
				The page you are looking for does not exist.
			</p>

			<div>
				<Link to="/" className="btn btn--primary">
					Back to shop
				</Link>
			</div>
		</section>
	)
}
