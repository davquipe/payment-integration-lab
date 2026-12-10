import { Link } from 'react-router'

import {
	ShoppingBag,
	Minus,
	Plus,
	Trash2,
	ArrowLeft,
	RefreshCw,
	ShieldCheck,
	Package,
} from 'lucide-react'

import { useCart } from '../../features/cart/hooks/use-cart'

import { CART_LIMITS } from '../../features/cart/types/cart.types'

import { ProductVisual } from '../../features/products/components/product-visual'

import { formatCurrency } from '../../shared/utils/currency'

import './cart-page.scss'

export function CartPage() {
	const cart = useCart()

	if (cart.isEmpty) {
		return (
			<section className="container page cart">
				<div className="cart__empty">
					<ShoppingBag size={64} strokeWidth={1} />

					<h1>Your bag is empty.</h1>

					<p>Discover something you will love.</p>

					<Link to="/products" className="btn btn--primary">
						Explore products
					</Link>
				</div>
			</section>
		)
	}

	return (
		<section className="container page cart">
			<Link to="/products" className="cart__back">
				<ArrowLeft size={16} />
				Continue shopping
			</Link>

			<div className="cart__heading">
				<div>
					<h1 className="page__title">Shopping bag</h1>

					<p className="page__desc">{cart.count} items in your bag</p>
				</div>

				<button
					type="button"
					className="btn btn--secondary"
					onClick={cart.clear}>
					Clear bag
				</button>
			</div>

			{cart.isError && (
				<p className="cart__notice" role="alert">
					Unable to verify current product prices. Please try again.
				</p>
			)}

			{cart.hasUnavailable && (
				<p className="cart__notice" role="alert">
					Some products are unavailable. Remove them before
					continuing.
				</p>
			)}

			<div className="cart__grid">
				<div className="cart__items" aria-busy={cart.isFetching}>
					{cart.lines.map((line) => (
						<article key={line.productId} className="cart__item">
							<div className="cart__visual">
								{line.product ? (
									<ProductVisual
										slug={line.product.slug}
										size={48}
									/>
								) : (
									<Package size={48} strokeWidth={1} />
								)}
							</div>

							<div className="cart__info">
								{line.product ? (
									<>
										<h2>
											<Link
												to={`/products/${line.productId}`}>
												{line.product.name}
											</Link>
										</h2>

										<p>
											{formatCurrency(
												line.product.unitAmount,
												line.product.currency,
											)}
										</p>
									</>
								) : (
									<h2>
										{cart.isFetching
											? 'Loading product...'
											: 'Product unavailable'}
									</h2>
								)}

								{line.product && !line.available && (
									<p className="cart__error">
										This product cannot be purchased.
									</p>
								)}

								<div className="cart__quantity">
									<button
										type="button"
										aria-label={`Decrease quantity of ${
											line.product?.name ?? line.productId
										}`}
										disabled={line.quantity <= 1}
										onClick={() => {
											cart.changeQuantity(
												line.productId,
												line.quantity - 1,
											)
										}}>
										<Minus size={16} />
									</button>

									<span>{line.quantity}</span>

									<button
										type="button"
										aria-label={`Increase quantity of ${
											line.product?.name ?? line.productId
										}`}
										disabled={
											!line.available ||
											line.quantity >=
												CART_LIMITS.maxQuantity
										}
										onClick={() => {
											cart.changeQuantity(
												line.productId,
												line.quantity + 1,
											)
										}}>
										<Plus size={16} />
									</button>
								</div>
							</div>

							<div className="cart__actions">
								<strong>
									{line.totalAmount === null
										? '—'
										: formatCurrency(
												line.totalAmount,
												CART_LIMITS.currency,
											)}
								</strong>

								<button
									type="button"
									className="cart__remove"
									aria-label={`Remove ${
										line.product?.name ?? line.productId
									} from bag`}
									onClick={() => {
										cart.remove(line.productId)
									}}>
									<Trash2 size={18} />
								</button>
							</div>
						</article>
					))}
				</div>

				<aside className="cart__summary">
					<h2>Order summary</h2>

					<dl className="cart__totals">
						<div>
							<dt>Subtotal</dt>

							<dd>
								{cart.subtotal === null
									? '—'
									: formatCurrency(cart.subtotal)}
							</dd>
						</div>

						<div>
							<dt>Additional charges</dt>
							<dd>None</dd>
						</div>

						<div className="cart__total">
							<dt>Estimated total</dt>

							<dd>
								{cart.subtotal === null
									? '—'
									: formatCurrency(cart.subtotal)}
							</dd>
						</div>
					</dl>

					<button
						type="button"
						className="btn btn--secondary"
						disabled={cart.isFetching}
						onClick={() => {
							void cart.refresh()
						}}>
						<RefreshCw size={16} />

						{cart.isFetching
							? 'Checking prices...'
							: 'Refresh prices'}
					</button>

					{cart.subtotal !== null && !cart.canCheckout && (
						<p className="cart__error">
							Your order total is outside the allowed range.
						</p>
					)}

					{cart.canCheckout ? (
						<Link to="/checkout" className="btn btn--primary">
							Proceed to checkout
						</Link>
					) : (
						<button
							type="button"
							className="btn btn--primary"
							disabled>
							Proceed to checkout
						</button>
					)}

					<p className="cart__note">
						Review your order before paying. Final prices are
						confirmed by our server.
					</p>

					<div className="cart__secure">
						<ShieldCheck size={18} />

						<span>Secure payments powered by Stripe</span>
					</div>
				</aside>
			</div>
		</section>
	)
}
