import { describe, expect, it } from 'vitest'

import { screen } from '@testing-library/react'

import { http, HttpResponse } from 'msw'

import { Route, Routes } from 'react-router'

import { CheckoutResultPage } from '../../pages/checkout-result/checkout-result-page'

import { sessionStarted } from '../../features/auth/model/auth-slice'

import { addItem } from '../../features/cart/model/cart-slice'

import {
	loadAttempt,
	saveAttempt,
} from '../../features/checkout/utils/checkout.storage'

import { store } from '../../app/store/store'

import {
	createAuthSession,
	createCheckoutAttempt,
	createOrder,
	IDS,
	SESSION_ID,
} from '../fixtures'

import { API_URL, server } from '../server'

import { renderApp } from '../render'

function CheckoutRoutes() {
	return (
		<Routes>
			<Route
				path="/checkout/success"
				element={<CheckoutResultPage mode="success" />}
			/>

			<Route
				path="/checkout/cancel"
				element={<CheckoutResultPage mode="cancel" />}
			/>

			<Route path="/products" element={<h1>Products</h1>} />

			<Route path="/orders/:id" element={<h1>Order details</h1>} />
		</Routes>
	)
}

function initializeCheckout(origin: 'cart' | 'history' = 'cart') {
	store.dispatch(sessionStarted(createAuthSession()))

	store.dispatch(addItem(IDS.product))

	saveAttempt(IDS.customer, createCheckoutAttempt(origin))
}

const SUCCESS_URL = `/checkout/success?session_id=${SESSION_ID}`

describe('Checkout result verification', () => {
	it('does not trust an arbitrary success URL', () => {
		store.dispatch(sessionStarted(createAuthSession()))

		renderApp(
			<CheckoutRoutes />,
			'/checkout/success?session_id=cs_test_fake',
		)

		expect(
			screen.getByRole('heading', {
				name: 'Checkout not found',
			}),
		).toBeInTheDocument()

		expect(
			screen.queryByRole('heading', {
				name: 'Payment successful.',
			}),
		).not.toBeInTheDocument()
	})

	it('rejects a session that does not match the saved checkout', () => {
		initializeCheckout()

		renderApp(
			<CheckoutRoutes />,
			'/checkout/success?session_id=cs_test_wrong',
		)

		expect(
			screen.getByRole('heading', {
				name: 'Checkout not found',
			}),
		).toBeInTheDocument()

		expect(store.getState().cart.items).toHaveLength(1)
	})

	it('preserves the cart when payment verification fails', async () => {
		initializeCheckout()

		server.use(
			http.get(`${API_URL}/orders/${IDS.order}`, () =>
				HttpResponse.json(createOrder('PENDING')),
			),

			http.post(`${API_URL}/payments/${IDS.payment}/reconcile`, () =>
				HttpResponse.json(
					{ message: 'Provider unavailable' },
					{ status: 503 },
				),
			),
		)

		renderApp(<CheckoutRoutes />, SUCCESS_URL)

		expect(await screen.findByRole('alert')).toHaveTextContent(
			'Automatic payment verification failed',
		)

		expect(
			screen.getByRole('heading', {
				name: 'Verifying your payment...',
			}),
		).toBeInTheDocument()

		expect(
			screen.queryByRole('heading', {
				name: 'Payment successful.',
			}),
		).not.toBeInTheDocument()

		expect(store.getState().cart.items).toHaveLength(1)

		expect(loadAttempt(IDS.customer)).not.toBeNull()
	})

	it('rejects a paid order belonging to another customer', async () => {
		initializeCheckout()

		server.use(
			http.get(`${API_URL}/orders/${IDS.order}`, () =>
				HttpResponse.json({
					...createOrder('PAID'),
					userId: IDS.other,
				}),
			),
		)

		renderApp(<CheckoutRoutes />, SUCCESS_URL)

		await screen.findByRole('button', {
			name: 'Refresh status',
		})

		expect(
			screen.queryByRole('heading', {
				name: 'Payment successful.',
			}),
		).not.toBeInTheDocument()

		expect(store.getState().cart.items).toHaveLength(1)
	})

	it('confirms a server-verified payment and clears the matching cart', async () => {
		initializeCheckout()

		server.use(
			http.get(`${API_URL}/orders/${IDS.order}`, () =>
				HttpResponse.json(createOrder('PAID')),
			),
		)

		const { user } = renderApp(<CheckoutRoutes />, SUCCESS_URL)

		expect(
			await screen.findByRole('heading', {
				name: 'Payment successful.',
			}),
		).toBeInTheDocument()

		expect(store.getState().cart.items).toHaveLength(1)

		await user.click(
			screen.getByRole('button', {
				name: 'Continue shopping',
			}),
		)

		expect(
			await screen.findByRole('heading', {
				name: 'Products',
			}),
		).toBeInTheDocument()

		expect(store.getState().cart.items).toEqual([])

		expect(loadAttempt(IDS.customer)).toBeNull()
	})

	it('preserves a new shopping cart after recovering an old order', async () => {
		initializeCheckout('history')

		store.dispatch(addItem(IDS.otherProduct))

		const previousCart = store.getState().cart.items

		server.use(
			http.get(`${API_URL}/orders/${IDS.order}`, () =>
				HttpResponse.json(createOrder('PAID')),
			),
		)

		const { user } = renderApp(<CheckoutRoutes />, SUCCESS_URL)

		expect(
			await screen.findByText(
				'Your current shopping bag will be preserved.',
			),
		).toBeInTheDocument()

		await user.click(
			screen.getByRole('button', {
				name: 'Continue shopping',
			}),
		)

		expect(
			await screen.findByRole('heading', {
				name: 'Products',
			}),
		).toBeInTheDocument()

		expect(store.getState().cart.items).toEqual(previousCart)

		expect(loadAttempt(IDS.customer)).toBeNull()
	})

	it('does not cancel an order when returning from the cancel URL', async () => {
		initializeCheckout()

		server.use(
			http.get(`${API_URL}/orders/${IDS.order}`, () =>
				HttpResponse.json(createOrder('PENDING')),
			),
		)

		renderApp(<CheckoutRoutes />, '/checkout/cancel')

		expect(
			await screen.findByText('PENDING', {
				exact: true,
			}),
		).toBeInTheDocument()

		expect(
			screen.getByRole('heading', {
				name: 'You left the payment page.',
			}),
		).toBeInTheDocument()

		expect(loadAttempt(IDS.customer)).not.toBeNull()

		expect(store.getState().cart.items).toHaveLength(1)
	})
})
