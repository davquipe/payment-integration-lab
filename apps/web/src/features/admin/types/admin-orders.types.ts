import type {
	Order,
	OrderStatus,
	RefundStatus,
} from '../../orders/types/order.types'

import type { PaymentStatus } from '../../payments/types/payment.types'

import type { PaginatedResponse } from '../../../shared/types/pagination.types'

export type AdminOrderStatus = 'all' | OrderStatus

export interface AdminCustomer {
	id: string
	name: string
	email: string
}

export interface AdminOrderListItem {
	id: string
	status: OrderStatus
	totalAmount: number
	currency: string
	createdAt: string
	user: AdminCustomer

	payment: {
		id: string
		status: PaymentStatus
	} | null

	_count: {
		items: number
	}
}

export interface AdminOrdersQuery {
	page: number
	limit: number
	status: AdminOrderStatus
	search?: string
}

export type AdminOrdersResponse = PaginatedResponse<AdminOrderListItem>

export interface AdminOrderPayment {
	id: string
	status: PaymentStatus
	amount: number
	currency: string
	paidAt: string | null
	stripeCheckoutSessionId: string | null
	stripePaymentIntentId: string | null
}

export interface AdminOrderDetails {
	order: Order
	customer: AdminCustomer
	payment: AdminOrderPayment | null
}

export type RefundReason = 'requested_by_customer' | 'duplicate'

export type RefundFinancialStatus =
	| 'NOT_REFUNDED'
	| 'PARTIALLY_REFUNDED'
	| 'REFUNDED'

export interface Refund {
	id: string
	paymentId: string
	requestedById: string
	requestId: string
	stripeRefundId: string | null
	amount: number
	currency: string
	reason: RefundReason
	status: RefundStatus
	failureReason: string | null
	version: number
	createdAt: string
	updatedAt: string
}

export interface RefundSummary {
	paymentId: string
	originalAmount: number
	refundedAmount: number
	reservedAmount: number
	availableAmount: number
	netAmount: number
	currency: string
	financialStatus: RefundFinancialStatus
	refunds: Refund[]
}

export interface CreateRefundPayload {
	requestId: string
	amount: number
	reason: RefundReason
}

export interface CreateRefundRequest {
	orderId: string
	paymentId: string
	body: CreateRefundPayload
}

export interface ReconcileRefundRequest {
	orderId: string
	paymentId: string
	refundId: string
}
