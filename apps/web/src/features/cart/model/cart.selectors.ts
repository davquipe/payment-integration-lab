import { createSelector } from '@reduxjs/toolkit'

import type { CartState } from '../types/cart.types'

type CartRootState = {
	cart: CartState
}

export const selectCartItems = (state: CartRootState) => state.cart.items

export const selectCartCount = createSelector(
	[selectCartItems],

	(items) => items.reduce((total, item) => total + item.quantity, 0),
)

export const selectCartProductIds = createSelector(
	[selectCartItems],

	(items) => items.map((item) => item.productId).sort(),
)
