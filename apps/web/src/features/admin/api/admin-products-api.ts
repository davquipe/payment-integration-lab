import { baseApi } from '../../../shared/api/base-api'

import type { Product } from '../../products/types/product.types'

import type {
	AdminProductsQuery,
	AdminProductsResponse,
	ProductPayload,
	UpdateProductRequest,
	UpdateProductAvailabilityRequest,
} from '../types/admin-products.types'

export const adminProductsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getAdminProducts: builder.query<
			AdminProductsResponse,
			AdminProductsQuery
		>({
			query: (params) => ({
				url: '/admin/products',
				params,
			}),

			providesTags: (result) => [
				{ type: 'Product', id: 'LIST' },

				...(result?.data.map(({ id }) => ({
					type: 'Product' as const,
					id,
				})) ?? []),
			],
		}),

		createProduct: builder.mutation<Product, ProductPayload>({
			query: (body) => ({
				url: '/products',
				method: 'POST',
				body,
			}),

			invalidatesTags: (result) =>
				result
					? [
							{ type: 'Product', id: 'LIST' },
							{ type: 'Product', id: result.id },
						]
					: [],
		}),

		updateProduct: builder.mutation<Product, UpdateProductRequest>({
			query: ({ id, body }) => ({
				url: `/products/${id}`,
				method: 'PATCH',
				body,
			}),

			invalidatesTags: (result) =>
				result
					? [
							{ type: 'Product', id: 'LIST' },
							{ type: 'Product', id: result.id },
						]
					: [],
		}),

		updateProductAvailability: builder.mutation<
			Product,
			UpdateProductAvailabilityRequest
		>({
			query: ({ id, isActive }) => ({
				url: `/admin/products/${id}/availability`,
				method: 'PATCH',
				body: {
					isActive,
				},
			}),

			invalidatesTags: (result) =>
				result
					? [
							{ type: 'Product', id: 'LIST' },
							{ type: 'Product', id: result.id },
						]
					: [],
		}),
	}),
})

export const {
	useGetAdminProductsQuery,
	useCreateProductMutation,
	useUpdateProductMutation,
	useUpdateProductAvailabilityMutation,
} = adminProductsApi
