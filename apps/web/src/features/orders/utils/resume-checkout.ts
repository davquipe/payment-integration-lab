import {
	loadAttempt,
	saveAttempt,
	sameItems,
} from '../../checkout/utils/checkout.storage'

import type { CheckoutAttempt } from '../../checkout/types/checkout.types'

import type { OrderDetails } from '../types/order.types'

export function resumeCheckout(userId: string, details: OrderDetails): void {
	const { order, payment } = details

	if (order.userId !== userId) {
		throw new Error('This order does not belong to your account.')
	}

	if (order.status !== 'PENDING') {
		throw new Error('This order is no longer pending.')
	}

	if (payment && payment.status !== 'PENDING') {
		throw new Error('This payment cannot be resumed.')
	}

	const existing = loadAttempt(userId)

	if (existing) {
		if (
			existing.orderId !== order.id ||
			existing.requestId !== order.requestId ||
			!sameItems(existing.items, order.items)
		) {
			throw new Error(
				'Another checkout is already active. Review it first.',
			)
		}

		return
	}

	const sessionId = payment?.stripeCheckoutSessionId ?? null

	if (sessionId && !sessionId.startsWith('cs_test_')) {
		throw new Error('Invalid sandbox Checkout Session.')
	}

	const attempt: CheckoutAttempt = {
		version: 1,
		origin: 'history',
		requestId: order.requestId,
		items: order.items.map(({ productId, quantity }) => ({
			productId,
			quantity,
		})),
		estimatedAmount: order.totalAmount,
		orderId: order.id,
		paymentId: sessionId ? (payment?.id ?? null) : null,
		sessionId,
		checkoutStarted: payment !== null,
	}

	saveAttempt(userId, attempt)
}
