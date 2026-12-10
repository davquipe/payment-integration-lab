import type { CreateOrderItem } from '../../orders/types/order.types'

export interface CheckoutAttempt {
	version: 1
	origin?: 'cart' | 'history'
	requestId: string
	items: CreateOrderItem[]
	estimatedAmount: number
	orderId: string | null
	paymentId: string | null
	sessionId: string | null
	checkoutStarted: boolean
}
