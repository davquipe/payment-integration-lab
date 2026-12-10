import type { PaginatedResponse } from '../../../shared/types/pagination.types'

export interface Product {
	id: string
	name: string
	slug: string
	description: string
	unitAmount: number
	currency: string
	isActive: boolean
	createdAt: string
	updatedAt: string
}

export interface ProductsQuery {
	page?: number
	limit?: number
	search?: string
}

export type ProductsResponse = PaginatedResponse<Product>
