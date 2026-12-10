import type { PaginatedResponse } from '../../../shared/types/pagination.types'

export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED'

export interface OrderItem {
	id: string
	orderId: string
	productId: string
	productName: string
	quantity: number
	unitAmount: number
	totalAmount: number
}

export interface Order {
	id: string
	userId: string
	requestId: string
	status: OrderStatus
	totalAmount: number
	currency: string
	items: OrderItem[]
	createdAt: string
	updatedAt: string
}

export interface CreateOrderItem {
	productId: string
	quantity: number
}

export interface CreateOrderRequest {
	requestId: string
	items: CreateOrderItem[]
}

export interface OrdersQuery {
	page?: number
	limit?: number
}

export type OrdersResponse = PaginatedResponse<Order>

export type FinancialStatus =
	| 'UNPAID'
	| 'PAID'
	| 'PARTIALLY_REFUNDED'
	| 'REFUNDED'

export type RefundStatus =
	| 'REQUESTED'
	| 'PENDING'
	| 'REQUIRES_ACTION'
	| 'SUCCEEDED'
	| 'FAILED'
	| 'CANCELED'

export interface OrderPaymentDetails {
	id: string
	status: 'PENDING' | 'SUCCEEDED' | 'EXPIRED'
	amount: number
	currency: string
	paidAt: string | null
	stripeCheckoutSessionId: string | null
}

export interface OrderRefund {
	id: string
	amount: number
	currency: string
	status: RefundStatus
	createdAt: string
	updatedAt: string
}

export interface OrderFinancialSummary {
	status: FinancialStatus
	paidAmount: number
	refundedAmount: number
	netPaidAmount: number
	currency: string
}

export interface OrderDetails {
	order: Order
	payment: OrderPaymentDetails | null
	refunds: OrderRefund[]
	financial: OrderFinancialSummary
}
