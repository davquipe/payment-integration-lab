import type { OrderStatus } from '../../orders/types/order.types'

export interface AdminRecentOrder {
	id: string
	status: OrderStatus
	totalAmount: number
	currency: string
	createdAt: string
}

export interface AdminDashboard {
	currency: string
	generatedAt: string

	orders: {
		total: number
		byStatus: Record<OrderStatus, number>
	}

	products: {
		total: number
		active: number
		inactive: number
	}

	payments: {
		grossAmount: number
		refundedAmount: number
		netAmount: number
		succeededCount: number
		pendingCount: number
	}

	recentOrders: AdminRecentOrder[]
}
