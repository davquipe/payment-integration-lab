import { baseApi } from '../../../shared/api/base-api'

import type { Product } from '../../products/types/product.types'

interface CartProductResult {
	productId: string
	product: Product | null
}

function isProduct(value: unknown): value is Product {
	if (typeof value !== 'object' || value === null) {
		return false
	}

	const product = value as Record<string, unknown>

	return (
		typeof product.id === 'string' &&
		typeof product.name === 'string' &&
		typeof product.slug === 'string' &&
		typeof product.description === 'string' &&
		typeof product.unitAmount === 'number' &&
		Number.isSafeInteger(product.unitAmount) &&
		product.unitAmount > 0 &&
		typeof product.currency === 'string' &&
		typeof product.isActive === 'boolean' &&
		typeof product.createdAt === 'string' &&
		typeof product.updatedAt === 'string'
	)
}

export const cartApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getCartProducts: builder.query<CartProductResult[], string[]>({
			async queryFn(productIds, _api, _extraOptions, baseQuery) {
				try {
					const results = await Promise.all(
						productIds.map((productId) =>
							baseQuery({
								url: `/products/${productId}`,
								method: 'GET',
							}),
						),
					)

					const products: CartProductResult[] = []

					for (const [index, result] of results.entries()) {
						const productId = productIds[index]

						if (!productId) {
							return {
								error: {
									status: 'CUSTOM_ERROR',
									error: 'Invalid cart product',
								},
							}
						}

						if (result.error) {
							if (result.error.status === 404) {
								products.push({
									productId,
									product: null,
								})

								continue
							}

							return {
								error: result.error,
							}
						}

						if (
							!isProduct(result.data) ||
							result.data.id !== productId
						) {
							return {
								error: {
									status: 'CUSTOM_ERROR',
									error: 'Invalid product response',
								},
							}
						}

						products.push({
							productId,
							product: result.data,
						})
					}

					return {
						data: products,
					}
				} catch {
					return {
						error: {
							status: 'CUSTOM_ERROR',
							error: 'Unable to load cart products',
						},
					}
				}
			},

			providesTags: (_result, _error, productIds) => [
				{ type: 'Product', id: 'LIST' },

				...productIds.map((id) => ({
					type: 'Product' as const,
					id,
				})),
			],
		}),
	}),
})

export const { useGetCartProductsQuery } = cartApi
