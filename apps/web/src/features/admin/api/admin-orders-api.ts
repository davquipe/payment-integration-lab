import { baseApi } from '../../../shared/api/base-api'

import type {
	AdminOrdersQuery,
	AdminOrdersResponse,
	AdminOrderDetails,
	RefundSummary,
	CreateRefundRequest,
	ReconcileRefundRequest,
} from '../types/admin-orders.types'

function financialTags(orderId: string, paymentId: string) {
	return [
		{ type: 'Order' as const, id: 'LIST' },
		{ type: 'Order' as const, id: orderId },
		{ type: 'Payment' as const, id: paymentId },
		{ type: 'Refund' as const, id: paymentId },
	]
}

export const adminOrdersApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getAdminOrders: builder.query<AdminOrdersResponse, AdminOrdersQuery>({
			query: (params) => ({
				url: '/admin/orders',
				params,
			}),

			providesTags: (result) => [
				{ type: 'Order', id: 'LIST' },

				...(result?.data.map(({ id }) => ({
					type: 'Order' as const,
					id,
				})) ?? []),
			],
		}),

		getAdminOrder: builder.query<AdminOrderDetails, string>({
			query: (id) => `/admin/orders/${id}`,

			providesTags: (result, _error, id) => [
				{ type: 'Order', id },

				...(result?.payment
					? [
							{
								type: 'Payment' as const,
								id: result.payment.id,
							},
						]
					: []),
			],
		}),

		getRefundSummary: builder.query<RefundSummary, string>({
			query: (paymentId) => `/payments/${paymentId}/refunds`,

			providesTags: (_result, _error, paymentId) => [
				{ type: 'Refund', id: paymentId },
				{ type: 'Payment', id: paymentId },
			],
		}),

		createRefund: builder.mutation<unknown, CreateRefundRequest>({
			query: ({ paymentId, body }) => ({
				url: `/payments/${paymentId}/refunds`,
				method: 'POST',
				body,
			}),

			invalidatesTags: (_result, _error, args) =>
				financialTags(args.orderId, args.paymentId),
		}),

		reconcileRefund: builder.mutation<unknown, ReconcileRefundRequest>({
			query: ({ refundId }) => ({
				url: `/refunds/${refundId}/reconcile`,
				method: 'POST',
			}),

			invalidatesTags: (_result, _error, args) =>
				financialTags(args.orderId, args.paymentId),
		}),
	}),
})

export const {
	useGetAdminOrdersQuery,
	useGetAdminOrderQuery,
	useGetRefundSummaryQuery,
	useCreateRefundMutation,
	useReconcileRefundMutation,
} = adminOrdersApi
