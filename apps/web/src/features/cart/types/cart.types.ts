export const CART_LIMITS = {
	maxItems: 20,
	maxQuantity: 10,
	minAmount: 50,
	maxAmount: 99_999_999,
	currency: 'usd',
} as const

export interface CartItem {
	productId: string
	quantity: number
}

export interface CartState {
	items: CartItem[]
}
