import { CART_LIMITS } from '../../cart/types/cart.types'

import { isUuidV4 } from '../../../shared/utils/uuid'

import type { CheckoutAttempt } from '../types/checkout.types'

import type { CreateOrderItem } from '../../orders/types/order.types'

function storageKey(userId: string): string {
	return `nexus.checkout.v1.${userId}`
}

export function sameItems(
	first: readonly CreateOrderItem[],
	second: readonly CreateOrderItem[],
): boolean {
	return (
		first.length === second.length &&
		first.every((item) =>
			second.some(
				(current) =>
					current.productId === item.productId &&
					current.quantity === item.quantity,
			),
		)
	)
}

function isOrderItem(value: unknown): value is CreateOrderItem {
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

function isCheckoutAttempt(value: unknown): value is CheckoutAttempt {
	if (typeof value !== 'object' || value === null) {
		return false
	}

	const attempt = value as Record<string, unknown>

	if (
		attempt.version !== 1 ||
		(attempt.origin !== undefined &&
			attempt.origin !== 'cart' &&
			attempt.origin !== 'history') ||
		!isUuidV4(attempt.requestId) ||
		!Array.isArray(attempt.items) ||
		attempt.items.length < 1 ||
		attempt.items.length > CART_LIMITS.maxItems ||
		!attempt.items.every(isOrderItem) ||
		typeof attempt.estimatedAmount !== 'number' ||
		!Number.isSafeInteger(attempt.estimatedAmount) ||
		attempt.estimatedAmount < CART_LIMITS.minAmount ||
		attempt.estimatedAmount > CART_LIMITS.maxAmount ||
		typeof attempt.checkoutStarted !== 'boolean'
	) {
		return false
	}

	const ids = attempt.items.map((item: CreateOrderItem) => item.productId)

	if (new Set(ids).size !== ids.length) {
		return false
	}

	const validOrderId = attempt.orderId === null || isUuidV4(attempt.orderId)

	const validPaymentReference =
		(attempt.paymentId === null && attempt.sessionId === null) ||
		(isUuidV4(attempt.paymentId) &&
			typeof attempt.sessionId === 'string' &&
			attempt.sessionId.startsWith('cs_test_') &&
			isUuidV4(attempt.orderId) &&
			attempt.checkoutStarted)

	return (
		validOrderId &&
		validPaymentReference &&
		(!attempt.checkoutStarted || isUuidV4(attempt.orderId))
	)
}

export function loadAttempt(userId: string): CheckoutAttempt | null {
	const raw = sessionStorage.getItem(storageKey(userId))

	if (raw === null) {
		return null
	}

	const value: unknown = JSON.parse(raw)

	if (!isCheckoutAttempt(value)) {
		throw new Error('Invalid saved checkout')
	}

	return value
}

export function saveAttempt(userId: string, attempt: CheckoutAttempt): void {
	sessionStorage.setItem(storageKey(userId), JSON.stringify(attempt))
}

export function removeAttempt(userId: string): void {
	sessionStorage.removeItem(storageKey(userId))
}
