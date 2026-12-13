import { describe, expect, it, vi } from 'vitest'

import { screen, waitFor } from '@testing-library/react'

import { http, HttpResponse } from 'msw'

import { RefundManager } from '../../features/admin/components/refund-manager'

import type {
	AdminOrderPayment,
	RefundSummary,
} from '../../features/admin/types/admin-orders.types'

import { loadRefundAttempt } from '../../features/admin/utils/refund.storage'

import { sessionStarted } from '../../features/auth/model/auth-slice'

import { store } from '../../app/store/store'

import { createAuthSession, DATE, IDS, SESSION_ID } from '../fixtures'

import { API_URL, server } from '../server'

import { renderApp } from '../render'

const payment: AdminOrderPayment = {
	id: IDS.payment,
	status: 'SUCCEEDED',
	amount: 10000,
	currency: 'usd',
	paidAt: DATE,
	stripeCheckoutSessionId: SESSION_ID,
	stripePaymentIntentId: 'pi_test_nexus',
}

const REFUND_URL = `${API_URL}/payments/${IDS.payment}/refunds`

function createSummary(): RefundSummary {
	return {
		paymentId: IDS.payment,
		originalAmount: 10000,
		refundedAmount: 0,
		reservedAmount: 0,
		availableAmount: 10000,
		netAmount: 10000,
		currency: 'usd',
		financialStatus: 'NOT_REFUNDED',
		refunds: [],
	}
}

function initializeAdmin() {
	store.dispatch(sessionStarted(createAuthSession('ADMIN')))
}

function renderRefundManager() {
	return renderApp(
		<RefundManager
			userId={IDS.admin}
			orderId={IDS.order}
			payment={payment}
		/>,
	)
}

describe('RefundManager', () => {
	it('blocks refund amounts above the available balance', async () => {
		initializeAdmin()

		server.use(
			http.get(REFUND_URL, () => HttpResponse.json(createSummary())),
		)

		const { user } = renderRefundManager()

		const amount = await screen.findByLabelText('Amount (USD)')

		await user.type(amount, '100.01')

		expect(
			screen.getByRole('button', {
				name: 'Review refund',
			}),
		).toBeDisabled()

		expect(
			screen.getByText(
				'Enter a valid amount within the available refund balance.',
			),
		).toBeInTheDocument()

		expect(loadRefundAttempt(IDS.admin, IDS.payment)).toBeNull()
	})

	it('preserves the request ID after failure and reuses it after remounting', async () => {
		initializeAdmin()

		vi.spyOn(window, 'confirm').mockReturnValue(true)

		const requests: unknown[] = []

		let summary = createSummary()

		server.use(
			http.get(REFUND_URL, () => HttpResponse.json(summary)),

			http.post(REFUND_URL, async ({ request }) => {
				const payload: unknown = await request.json()

				requests.push(payload)

				if (requests.length === 1) {
					return HttpResponse.json(
						{
							message: 'Provider response unknown',
						},
						{
							status: 503,
						},
					)
				}

				const saved = loadRefundAttempt(IDS.admin, IDS.payment)

				if (!saved) {
					return HttpResponse.json(
						{
							message: 'Missing saved refund',
						},
						{
							status: 400,
						},
					)
				}

				const refund = {
					id: IDS.refund,
					paymentId: IDS.payment,
					requestedById: IDS.admin,
					requestId: saved.requestId,
					stripeRefundId: 're_test_nexus',
					amount: saved.amount,
					currency: 'usd',
					reason: saved.reason,
					status: 'SUCCEEDED' as const,
					failureReason: null,
					version: 1,
					createdAt: DATE,
					updatedAt: DATE,
				}

				summary = {
					...summary,
					refundedAmount: saved.amount,
					availableAmount: payment.amount - saved.amount,
					netAmount: payment.amount - saved.amount,
					financialStatus: 'PARTIALLY_REFUNDED',
					refunds: [refund],
				}

				return HttpResponse.json(refund, { status: 201 })
			}),
		)

		const firstRender = renderRefundManager()

		const amount = await screen.findByLabelText('Amount (USD)')

		await firstRender.user.type(amount, '25.00')

		await firstRender.user.click(
			screen.getByRole('button', {
				name: 'Review refund',
			}),
		)

		expect(
			await screen.findByText('Refund outcome is not confirmed.', {
				exact: false,
			}),
		).toBeInTheDocument()

		const savedAttempt = loadRefundAttempt(IDS.admin, IDS.payment)

		expect(savedAttempt).not.toBeNull()

		expect(savedAttempt).toMatchObject({
			amount: 2500,
			reason: 'requested_by_customer',
		})

		expect(requests).toHaveLength(1)

		firstRender.unmount()

		const secondRender = renderRefundManager()

		expect(
			await screen.findByText('Saved refund request'),
		).toBeInTheDocument()

		const retry = await screen.findByRole('button', {
			name: 'Retry saved request',
		})

		await waitFor(() => {
			expect(retry).toBeEnabled()
		})

		await secondRender.user.click(retry)

		await waitFor(() => {
			expect(requests).toHaveLength(2)

			expect(loadRefundAttempt(IDS.admin, IDS.payment)).toBeNull()
		})

		expect(requests[0]).toEqual(savedAttempt)

		expect(requests[1]).toEqual(requests[0])

		expect(await screen.findByText('re_test_nexus')).toBeInTheDocument()

		expect(screen.getAllByText('$75.00')).toHaveLength(2)
	})
})
