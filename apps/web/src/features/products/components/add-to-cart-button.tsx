import { ShoppingBag, Check } from 'lucide-react'

import { useAppDispatch, useAppSelector } from '../../../app/store/hooks'

import { addItem } from '../../cart/model/cart-slice'

import { CART_LIMITS } from '../../cart/types/cart.types'

import type { Product } from '../types/product.types'

interface AddToCartButtonProps {
	product: Product
}

export function AddToCartButton({ product }: AddToCartButtonProps) {
	const dispatch = useAppDispatch()

	const items = useAppSelector((state) => state.cart.items)

	const quantity =
		items.find((item) => item.productId === product.id)?.quantity ?? 0

	const maxQuantityReached = quantity >= CART_LIMITS.maxQuantity

	const cartFull = quantity === 0 && items.length >= CART_LIMITS.maxItems

	const disabled = !product.isActive || maxQuantityReached || cartFull

	const label = !product.isActive
		? 'Unavailable'
		: maxQuantityReached
			? 'Maximum quantity'
			: cartFull
				? 'Bag is full'
				: quantity > 0
					? `Add another (${quantity} in bag)`
					: 'Add to bag'

	return (
		<button
			type="button"
			className="btn btn--primary"
			disabled={disabled}
			aria-label={`${label}: ${product.name}`}
			onClick={() => {
				dispatch(addItem(product.id))
			}}>
			{quantity > 0 ? <Check size={16} /> : <ShoppingBag size={16} />}

			{label}
		</button>
	)
}
