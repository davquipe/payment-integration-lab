import { createSlice } from '@reduxjs/toolkit'

import type { PayloadAction } from '@reduxjs/toolkit'

import { CART_LIMITS } from '../types/cart.types'

import type { CartItem } from '../types/cart.types'

import { isUuidV4 } from '../../../shared/utils/uuid'

import { loadCart } from '../utils/cart.storage'

const cartSlice = createSlice({
	name: 'cart',

	initialState: loadCart,

	reducers: {
		addItem(state, action: PayloadAction<string>) {
			if (!isUuidV4(action.payload)) {
				return
			}

			const productId = action.payload.toLowerCase()

			const existing = state.items.find(
				(item) => item.productId === productId,
			)

			if (existing) {
				if (existing.quantity < CART_LIMITS.maxQuantity) {
					existing.quantity += 1
				}

				return
			}

			if (state.items.length >= CART_LIMITS.maxItems) {
				return
			}

			state.items.push({
				productId,
				quantity: 1,
			})
		},

		setQuantity(state, action: PayloadAction<CartItem>) {
			const { productId, quantity } = action.payload

			if (
				!Number.isInteger(quantity) ||
				quantity < 1 ||
				quantity > CART_LIMITS.maxQuantity
			) {
				return
			}

			const item = state.items.find(
				(current) => current.productId === productId,
			)

			if (item) {
				item.quantity = quantity
			}
		},

		removeItem(state, action: PayloadAction<string>) {
			state.items = state.items.filter(
				(item) => item.productId !== action.payload,
			)
		},

		clearCart(state) {
			state.items = []
		},
	},
})

export const { addItem, setQuantity, removeItem, clearCart } = cartSlice.actions

export const cartReducer = cartSlice.reducer
