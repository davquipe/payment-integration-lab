import type { OrderStatus } from '../../orders/types/order.types'

export type PaymentStatus = 'PENDING' | 'SUCCEEDED' | 'EXPIRED'

export interface CreateCheckoutSessionRequest {
	orderId: string
}

export interface CheckoutSessionResponse {
	paymentId: string
	orderId: string
	sessionId: string
	checkoutUrl: string
	amount: number
	currency: string
	expiresAt: string
}

export interface Payment {
	id: string
	orderId: string
	status: PaymentStatus
	amount: number
	currency: string
	stripeCheckoutSessionId: string | null
	stripePaymentIntentId: string | null
	paidAt: string | null
	createdAt: string
	updatedAt: string
}

export interface PaymentReconciliation {
	paymentId: string
	orderId: string
	paymentStatus: PaymentStatus
	orderStatus: OrderStatus
}
