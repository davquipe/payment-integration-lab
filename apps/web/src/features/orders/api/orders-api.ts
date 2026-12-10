import { baseApi } from '../../../shared/api/base-api'

import type {
	Order,
	CreateOrderRequest,
	OrdersQuery,
	OrdersResponse,
	OrderDetails,
} from '../types/order.types'

export const ordersApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		createOrder: builder.mutation<Order, CreateOrderRequest>({
			query: (body) => ({
				url: '/orders',
				method: 'POST',
				body,
			}),

			invalidatesTags: (result) =>
				result
					? [
							{ type: 'Order', id: 'LIST' },
							{ type: 'Order', id: result.id },
						]
					: [],
		}),

		getOrders: builder.query<OrdersResponse, OrdersQuery>({
			query: (params) => ({
				url: '/orders',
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

		getOrder: builder.query<Order, string>({
			query: (id) => `/orders/${id}`,

			providesTags: (_result, _error, id) => [{ type: 'Order', id }],
		}),

		getOrderDetails: builder.query<OrderDetails, string>({
			query: (id) => `/orders/${id}/details`,

			providesTags: (result, _error, id) => [
				{ type: 'Order', id },

				...(result?.payment
					? [
							{
								type: 'Payment' as const,
								id: result.payment.id,
							},
							{
								type: 'Refund' as const,
								id: result.payment.id,
							},
						]
					: []),
			],
		}),
	}),
})

export const {
	useCreateOrderMutation,
	useGetOrdersQuery,
	useGetOrderQuery,
	useGetOrderDetailsQuery,
} = ordersApi
