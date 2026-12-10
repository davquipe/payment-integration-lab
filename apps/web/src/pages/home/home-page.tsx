import { ArrowDownRight, Headphones } from 'lucide-react'

import { Link } from 'react-router'

import { useGetProductsQuery } from '../../features/products/api/products-api'

import { ProductCard } from '../../features/products/components/product-card'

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

					<Link to="/products" className="btn btn--primary">
						Explore products
						<ArrowDownRight size={18} />
					</Link>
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

					<Link to="/products" className="btn btn--secondary">
						View all
					</Link>
				</div>

				{isLoading ? (
					<p role="status">Loading products...</p>
				) : isError ? (
					<div className="home__message" role="alert">
						<p>Unable to load products.</p>

						<button
							type="button"
							className="btn btn--secondary"
							onClick={() => {
								void refetch()
							}}
							disabled={isFetching}>
							Try again
						</button>
					</div>
				) : products.length === 0 ? (
					<p>No products available.</p>
				) : (
					<div className="home__grid">
						{products.map((product) => (
							<ProductCard key={product.id} product={product} />
						))}
					</div>
				)}
			</section>
		</div>
	)
}
