import type { AuthSession, Role } from '../features/auth/types/auth.types'

import type { Order, OrderStatus } from '../features/orders/types/order.types'

import type { CheckoutAttempt } from '../features/checkout/types/checkout.types'

export const IDS = {
	customer: '10000000-0000-4000-8000-000000000001',
	other: '10000000-0000-4000-8000-000000000002',
	admin: '10000000-0000-4000-8000-000000000003',
	product: '10000000-0000-4000-8000-000000000004',
	otherProduct: '10000000-0000-4000-8000-000000000005',
	order: '10000000-0000-4000-8000-000000000006',
	payment: '10000000-0000-4000-8000-000000000007',
	request: '10000000-0000-4000-8000-000000000008',
	item: '10000000-0000-4000-8000-000000000009',
	refund: '10000000-0000-4000-8000-000000000010',
} as const

export const DATE = '2026-12-12T12:00:00.000Z'

export const SESSION_ID = 'cs_test_nexus_integration'

export function createAuthSession(
	role: Role = 'CUSTOMER',
	accessToken = 'integration-access-token',
): AuthSession {
	return {
		accessToken,
		tokenType: 'Bearer',
		expiresIn: 900,

		user: {
			id: role === 'ADMIN' ? IDS.admin : IDS.customer,

			name: role === 'ADMIN' ? 'Test Administrator' : 'Test Customer',

			email: `${role.toLowerCase()}@example.com`,
			role,
			createdAt: DATE,
		},
	}
}

export function createOrder(status: OrderStatus = 'PENDING'): Order {
	return {
		id: IDS.order,
		userId: IDS.customer,
		requestId: IDS.request,
		status,
		totalAmount: 10000,
		currency: 'usd',
		createdAt: DATE,
		updatedAt: DATE,

		items: [
			{
				id: IDS.item,
				orderId: IDS.order,
				productId: IDS.product,
				productName: 'Test Product',
				quantity: 1,
				unitAmount: 10000,
				totalAmount: 10000,
			},
		],
	}
}

export function createCheckoutAttempt(
	origin: 'cart' | 'history' = 'cart',
): CheckoutAttempt {
	return {
		version: 1,
		origin,
		requestId: IDS.request,

		items: [
			{
				productId: IDS.product,
				quantity: 1,
			},
		],

		estimatedAmount: 10000,
		orderId: IDS.order,
		paymentId: IDS.payment,
		sessionId: SESSION_ID,
		checkoutStarted: true,
	}
}
