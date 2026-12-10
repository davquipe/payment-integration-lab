import { CART_LIMITS } from '../types/cart.types'

import type { CartState, CartItem } from '../types/cart.types'

import { isUuidV4 } from '../../../shared/utils/uuid'

const STORAGE_KEY = 'nexus.cart.v1'

function isCartItem(value: unknown): value is CartItem {
	if (typeof value !== 'object' || value === null) {
		return false
	}

	const item = value as Record<string, unknown>

	return (
		isUuidV4(item.productId) &&
		typeof item.quantity === 'number' &&
		Number.isInteger(item.quantity) &&
		item.quantity >= 1 &&
		item.quantity <= CART_LIMITS.maxQuantity
	)
}

export function loadCart(): CartState {
	try {
		const stored = localStorage.getItem(STORAGE_KEY)

		if (!stored) {
			return { items: [] }
		}

		const data: unknown = JSON.parse(stored)

		if (
			typeof data !== 'object' ||
			data === null ||
			!('version' in data) ||
			data.version !== 1 ||
			!('items' in data) ||
			!Array.isArray(data.items)
		) {
			return { items: [] }
		}

		const items: CartItem[] = []

		const seen = new Set<string>()

		for (const value of data.items) {
			if (!isCartItem(value)) {
				continue
			}

			const productId = value.productId.toLowerCase()

			if (seen.has(productId)) {
				continue
			}

			seen.add(productId)

			items.push({
				productId,
				quantity: value.quantity,
			})

			if (items.length >= CART_LIMITS.maxItems) {
				break
			}
		}

		return { items }
	} catch {
		return { items: [] }
	}
}

export function saveCart(state: CartState): void {
	try {
		localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				version: 1,
				items: state.items,
			}),
		)
	} catch {
		return
	}
}
