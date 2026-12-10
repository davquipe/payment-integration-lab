import { ArrowDownRight, Headphones, Package } from 'lucide-react'

import { useGetProductsQuery } from '../../features/products/api/products-api'

import { formatCurrency } from '../../shared/utils/currency'

import './home-page.scss'

export function HomePage() {
	const { data, isLoading, isFetching, isError, refetch } =
		useGetProductsQuery({
			page: 1,
			limit: 3,
		})

	const products = data?.data ?? []

	return (
		<div className="container home">
			<section className="home__hero">
				<div className="home__content">
					<span className="home__eyebrow">Designed for everyday</span>

					<h1 className="home__title">Upgrade your everyday.</h1>

					<p className="home__desc">
						Thoughtfully selected technology for work, life and
						everything in between.
					</p>

					<a href="#featured-products" className="btn btn--primary">
						Explore products
						<ArrowDownRight size={18} />
					</a>
				</div>

				<div className="home__visual" aria-hidden="true">
					<Headphones strokeWidth={0.8} />
				</div>
			</section>

			<section
				id="featured-products"
				className="home__featured"
				aria-busy={isFetching}>
				<div className="home__heading">
					<div>
						<h2>Featured products</h2>

						<p>Discover our latest essentials.</p>
					</div>

					{data && (
						<span className="home__count">
							{data.meta.total} products
						</span>
					)}
				</div>

				{isLoading ? (
					<p role="status">Loading products...</p>
				) : isError ? (
					<div className="home__message" role="alert">
						<p>Unable to load products.</p>

						<button
							type="button"
							className="btn btn--secondary"
							onClick={() => refetch()}
							disabled={isFetching}>
							Try again
						</button>
					</div>
				) : products.length === 0 ? (
					<p>No products available.</p>
				) : (
					<div className="home__grid">
						{products.map((product) => (
							<article key={product.id} className="home__card">
								<div className="home__image">
									<Package
										size={64}
										strokeWidth={1}
										aria-hidden="true"
									/>
								</div>

								<div className="home__info">
									<h3>{product.name}</h3>

									<p>{product.description}</p>

									<strong>
										{formatCurrency(
											product.unitAmount,
											product.currency,
										)}
									</strong>
								</div>
							</article>
						))}
					</div>
				)}
			</section>
		</div>
	)
}
