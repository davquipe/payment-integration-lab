import { configureStore } from '@reduxjs/toolkit'

import { setupListeners } from '@reduxjs/toolkit/query'

import { baseApi } from '../../shared/api/base-api'

import { authReducer } from '../../features/auth/model/auth-slice'

import { cartReducer } from '../../features/cart/model/cart-slice'

import { saveCart } from '../../features/cart/utils/cart.storage'

export const store = configureStore({
	reducer: {
		auth: authReducer,
		cart: cartReducer,
		[baseApi.reducerPath]: baseApi.reducer,
	},

	middleware: (getDefaultMiddleware) =>
		getDefaultMiddleware().concat(baseApi.middleware),

	devTools: false,
})

setupListeners(store.dispatch)

let previousCart = store.getState().cart

store.subscribe(() => {
	const currentCart = store.getState().cart

	if (currentCart !== previousCart) {
		previousCart = currentCart

		saveCart(currentCart)
	}
})

export type RootState = ReturnType<typeof store.getState>

export type AppDispatch = typeof store.dispatch

export type AppStore = typeof store
