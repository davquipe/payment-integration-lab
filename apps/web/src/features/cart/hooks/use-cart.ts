import { useAppDispatch, useAppSelector } from '../../../app/store/hooks'

import { useGetCartProductsQuery } from '../api/cart-api'

import {
	selectCartItems,
	selectCartCount,
	selectCartProductIds,
} from '../model/cart.selectors'

import { setQuantity, removeItem, clearCart } from '../model/cart-slice'

import { CART_LIMITS } from '../types/cart.types'

export function useCart() {
	const dispatch = useAppDispatch()

	const items = useAppSelector(selectCartItems)

	const count = useAppSelector(selectCartCount)

	const productIds = useAppSelector(selectCartProductIds)

	const query = useGetCartProductsQuery(productIds, {
		skip: items.length === 0,
		refetchOnMountOrArgChange: true,
		refetchOnFocus: true,
		refetchOnReconnect: true,
	})

	const productMap = new Map(
		query.currentData?.map(
			(item) => [item.productId, item.product] as const,
		) ?? [],
	)

	const lines = items.map((item) => {
		const product = productMap.get(item.productId) ?? null

		const available =
			product !== null &&
			product.isActive &&
			product.currency === CART_LIMITS.currency

		return {
			...item,
			product,
			available,
			totalAmount:
				available && product
					? product.unitAmount * item.quantity
					: null,
		}
	})

	const verified =
		items.length > 0 &&
		query.currentData !== undefined &&
		query.isSuccess &&
		!query.isFetching &&
		!query.isError

	const hasUnavailable = verified && lines.some((line) => !line.available)

	const subtotal =
		verified && !hasUnavailable
			? lines.reduce((total, line) => total + (line.totalAmount ?? 0), 0)
			: null

	const canCheckout =
		subtotal !== null &&
		Number.isSafeInteger(subtotal) &&
		subtotal >= CART_LIMITS.minAmount &&
		subtotal <= CART_LIMITS.maxAmount

	return {
		lines,
		count,
		subtotal,
		canCheckout,
		hasUnavailable,

		isEmpty: items.length === 0,
		isFetching: query.isFetching,
		isError: query.isError,

		refresh: query.refetch,

		changeQuantity(productId: string, quantity: number) {
			dispatch(
				setQuantity({
					productId,
					quantity,
				}),
			)
		},

		remove(productId: string) {
			dispatch(removeItem(productId))
		},

		clear() {
			dispatch(clearCart())
		},
	}
}
