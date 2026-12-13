import type { Product } from '../../products/types/product.types'

import type { PaginatedResponse } from '../../../shared/types/pagination.types'

export type ProductAvailability = 'all' | 'active' | 'inactive'

export interface AdminProductsQuery {
	page: number
	limit: number
	search?: string
	availability: ProductAvailability
}

export type AdminProductsResponse = PaginatedResponse<Product>

export interface ProductPayload {
	name: string
	slug: string
	description: string
	unitAmount: number
}

export interface UpdateProductRequest {
	id: string
	body: ProductPayload
}

export interface UpdateProductAvailabilityRequest {
	id: string
	isActive: boolean
}
