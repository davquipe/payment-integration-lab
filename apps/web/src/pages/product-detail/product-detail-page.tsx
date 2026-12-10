import { Link, useParams } from 'react-router'

import { ArrowLeft, ShieldCheck, CreditCard } from 'lucide-react'

import { skipToken } from '@reduxjs/toolkit/query'

import { useGetProductQuery } from '../../features/products/api/products-api'

import { ProductVisual } from '../../features/products/components/product-visual'

import { AddToCartButton } from '../../features/products/components/add-to-cart-button'

import { isUuidV4 } from '../../shared/utils/uuid'

import { formatCurrency } from '../../shared/utils/currency'

import './product-detail-page.scss'

export function ProductDetailPage() {
	const { id } = useParams<'id'>()

	const validId = isUuidV4(id)

	const query = useGetProductQuery(validId ? id.toLowerCase() : skipToken)

	const notFound =
		!validId ||
		(query.error && 'status' in query.error && query.error.status === 404)

	if (notFound) {
		return (
			<section className="container page">
				<h1 className="page__title">Product not found</h1>

				<div>
					<Link to="/products" className="btn btn--primary">
						Back to products
					</Link>
				</div>
			</section>
		)
	}

	if (query.isError) {
		return (
			<section className="container page">
				<p role="alert">Unable to load this product.</p>

				<div>
					<button
						type="button"
						className="btn btn--secondary"
						onClick={() => {
							void query.refetch()
						}}>
						Try again
					</button>
				</div>
			</section>
		)
	}

	const product = query.currentData

	if (!product) {
		return (
			<section className="container page">
				<p role="status">Loading product...</p>
			</section>
		)
	}

	return (
		<section className="container page detail">
			<Link to="/products" className="detail__back">
				<ArrowLeft size={16} />
				Back to products
			</Link>

			<div className="detail__grid">
				<div className="detail__visual">
					<ProductVisual slug={product.slug} size={180} />
				</div>

				<div className="detail__info">
					<span className="detail__category">NEXUS ESSENTIALS</span>

					<h1>{product.name}</h1>

					<strong className="detail__price">
						{formatCurrency(product.unitAmount, product.currency)}
					</strong>

					<p className="detail__desc">{product.description}</p>

					<AddToCartButton product={product} />

					<Link to="/cart" className="btn btn--secondary">
						View shopping bag
					</Link>

					<div className="detail__benefits">
						<span>
							<ShieldCheck size={18} />
							Secure checkout
						</span>

						<span>
							<CreditCard size={18} />
							Powered by Stripe
						</span>
					</div>
				</div>
			</div>
		</section>
	)
}
