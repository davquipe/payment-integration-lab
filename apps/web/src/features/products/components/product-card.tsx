import { Link } from 'react-router'

import { ProductVisual } from './product-visual'

import { AddToCartButton } from './add-to-cart-button'

import { formatCurrency } from '../../../shared/utils/currency'

import type { Product } from '../types/product.types'

import './product-card.scss'

interface ProductCardProps {
	product: Product
}

export function ProductCard({ product }: ProductCardProps) {
	return (
		<article className="product-card">
			<Link
				to={`/products/${product.id}`}
				className="product-card__visual"
				aria-label={`View ${product.name}`}>
				<ProductVisual slug={product.slug} />
			</Link>

			<div className="product-card__info">
				<h2 className="product-card__name">
					<Link to={`/products/${product.id}`}>{product.name}</Link>
				</h2>

				<p className="product-card__desc">{product.description}</p>

				<strong className="product-card__price">
					{formatCurrency(product.unitAmount, product.currency)}
				</strong>
			</div>

			<AddToCartButton product={product} />
		</article>
	)
}
