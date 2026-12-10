import { baseApi } from '../../../shared/api/base-api'

import type {
	Product,
	ProductsQuery,
	ProductsResponse,
} from '../types/product.types'

export const productsApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getProducts: builder.query<ProductsResponse, ProductsQuery>({
			query: (params) => ({
				url: '/products',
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

		getProduct: builder.query<Product, string>({
			query: (id) => `/products/${id}`,

			providesTags: (_result, _error, id) => [{ type: 'Product', id }],
		}),
	}),
})

export const { useGetProductsQuery, useGetProductQuery } = productsApi
