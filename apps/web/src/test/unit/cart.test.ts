import { describe, expect, it } from 'vitest'

import {
	cartReducer,
	addItem,
	setQuantity,
	removeItem,
	clearCart,
} from '../../features/cart/model/cart-slice'

import { loadCart, saveCart } from '../../features/cart/utils/cart.storage'

import { CART_LIMITS } from '../../features/cart/types/cart.types'

import type { CartState } from '../../features/cart/types/cart.types'

import { IDS } from '../fixtures'

function emptyCart(): CartState {
	return { items: [] }
}

describe('Cart reducer', () => {
	it('adds a valid product', () => {
		const state = cartReducer(emptyCart(), addItem(IDS.product))

		expect(state.items).toEqual([
			{
				productId: IDS.product,
				quantity: 1,
			},
		])
	})

	it('rejects invalid product identifiers', () => {
		const state = cartReducer(emptyCart(), addItem('invalid-product'))

		expect(state.items).toEqual([])
	})

	it('increments quantity without duplicating product lines', () => {
		let state = emptyCart()

		state = cartReducer(state, addItem(IDS.product))

		state = cartReducer(state, addItem(IDS.product))

		expect(state.items).toHaveLength(1)

		expect(state.items[0]?.quantity).toBe(2)
	})

	it('enforces maximum quantity', () => {
		let state = emptyCart()

		for (let index = 0; index < 30; index++) {
			state = cartReducer(state, addItem(IDS.product))
		}

		expect(state.items[0]?.quantity).toBe(CART_LIMITS.maxQuantity)
	})

	it('enforces maximum distinct products', () => {
		let state = emptyCart()

		for (let index = 0; index < 30; index++) {
			state = cartReducer(state, addItem(crypto.randomUUID()))
		}

		expect(state.items).toHaveLength(CART_LIMITS.maxItems)
	})

	it.each([0, -1, 11, 1.5, Number.NaN])(
		'rejects invalid quantity %s',
		(quantity) => {
			const initial = cartReducer(emptyCart(), addItem(IDS.product))

			const state = cartReducer(
				initial,
				setQuantity({
					productId: IDS.product,
					quantity,
				}),
			)

			expect(state.items[0]?.quantity).toBe(1)
		},
	)

	it('updates a valid quantity', () => {
		const initial = cartReducer(emptyCart(), addItem(IDS.product))

		const state = cartReducer(
			initial,
			setQuantity({
				productId: IDS.product,
				quantity: 5,
			}),
		)

		expect(state.items[0]?.quantity).toBe(5)
	})

	it('removes only the selected product', () => {
		const initial: CartState = {
			items: [
				{
					productId: IDS.product,
					quantity: 1,
				},
				{
					productId: IDS.otherProduct,
					quantity: 2,
				},
			],
		}

		const state = cartReducer(initial, removeItem(IDS.product))

		expect(state.items).toEqual([
			{
				productId: IDS.otherProduct,
				quantity: 2,
			},
		])
	})

	it('clears all products', () => {
		const initial = cartReducer(emptyCart(), addItem(IDS.product))

		expect(cartReducer(initial, clearCart())).toEqual(emptyCart())
	})
})

describe('Cart persistence', () => {
	it('restores a valid saved cart', () => {
		const state: CartState = {
			items: [
				{
					productId: IDS.product,
					quantity: 3,
				},
			],
		}

		saveCart(state)

		expect(loadCart()).toEqual(state)
	})

	it('handles corrupted JSON', () => {
		localStorage.setItem('nexus.cart.v1', '{invalid-json')

		expect(loadCart()).toEqual(emptyCart())
	})

	it('rejects unsupported storage versions', () => {
		localStorage.setItem(
			'nexus.cart.v1',
			JSON.stringify({
				version: 999,
				items: [
					{
						productId: IDS.product,
						quantity: 1,
					},
				],
			}),
		)

		expect(loadCart()).toEqual(emptyCart())
	})

	it('removes invalid and duplicate stored items', () => {
		localStorage.setItem(
			'nexus.cart.v1',
			JSON.stringify({
				version: 1,

				items: [
					{
						productId: IDS.product,
						quantity: 2,
					},
					{
						productId: IDS.product,
						quantity: 3,
					},
					{
						productId: 'invalid-id',
						quantity: 1,
					},
					{
						productId: IDS.otherProduct,
						quantity: 100,
					},
				],
			}),
		)

		expect(loadCart()).toEqual({
			items: [
				{
					productId: IDS.product,
					quantity: 2,
				},
			],
		})
	})

	it('does not trust prices from local storage', () => {
		localStorage.setItem(
			'nexus.cart.v1',
			JSON.stringify({
				version: 1,
				items: [
					{
						productId: IDS.product,
						quantity: 1,
						unitAmount: 1,
					},
				],
			}),
		)

		expect(loadCart().items).toEqual([
			{
				productId: IDS.product,
				quantity: 1,
			},
		])
	})
})
