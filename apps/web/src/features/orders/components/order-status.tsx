import type {
	OrderStatus as OrderState,
	FinancialStatus,
	RefundStatus,
} from '../types/order.types'

import type { PaymentStatus } from '../../payments/types/payment.types'

type Status = OrderState | FinancialStatus | RefundStatus | PaymentStatus

const labels: Record<Status, string> = {
	PENDING: 'Pending',
	PAID: 'Paid',
	CANCELLED: 'Cancelled',
	EXPIRED: 'Expired',
	UNPAID: 'Unpaid',
	PARTIALLY_REFUNDED: 'Partially refunded',
	REFUNDED: 'Refunded',
	REQUESTED: 'Requested',
	REQUIRES_ACTION: 'Requires action',
	SUCCEEDED: 'Succeeded',
	FAILED: 'Failed',
	CANCELED: 'Canceled',
}

interface OrderStatusProps {
	status: Status
}

export function OrderStatus({ status }: OrderStatusProps) {
	const modifier = status.toLowerCase().replaceAll('_', '-')

	return (
		<span className={`order-status order-status--${modifier}`}>
			{labels[status]}
		</span>
	)
}
