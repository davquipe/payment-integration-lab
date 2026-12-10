import { baseApi } from '../../../shared/api/base-api'

import type {
	Payment,
	PaymentReconciliation,
	CreateCheckoutSessionRequest,
	CheckoutSessionResponse,
} from '../types/payment.types'

export const paymentsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		createCheckoutSession: builder.mutation<
			CheckoutSessionResponse,
			CreateCheckoutSessionRequest
		>({
			query: (body) => ({
				url: '/checkout/sessions',
				method: 'POST',
				body,
			}),

			invalidatesTags: (result) =>
				result
					? [
							{
								type: 'Payment',
								id: result.paymentId,
							},
						]
					: [],
		}),

		getPayment: builder.query<Payment, string>({
			query: (id) => `/payments/${id}`,

			providesTags: (_result, _error, id) => [{ type: 'Payment', id }],
		}),

		reconcilePayment: builder.mutation<PaymentReconciliation, string>({
			query: (id) => ({
				url: `/payments/${id}/reconcile`,
				method: 'POST',
			}),

			invalidatesTags: (result) =>
				result
					? [
							{
								type: 'Payment',
								id: result.paymentId,
							},
							{
								type: 'Order',
								id: result.orderId,
							},
							{
								type: 'Order',
								id: 'LIST',
							},
						]
					: [],
		}),
	}),
})

export const {
	useCreateCheckoutSessionMutation,
	useGetPaymentQuery,
	useReconcilePaymentMutation,
} = paymentsApi
