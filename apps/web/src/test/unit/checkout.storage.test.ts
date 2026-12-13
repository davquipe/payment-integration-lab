import { describe, expect, it } from 'vitest'

import {
	loadAttempt,
	saveAttempt,
	removeAttempt,
	sameItems,
} from '../../features/checkout/utils/checkout.storage'

import { IDS, createCheckoutAttempt } from '../fixtures'

const STORAGE_KEY = `nexus.checkout.v1.${IDS.customer}`

describe('Checkout persistence', () => {
	it('returns null when no attempt exists', () => {
		expect(loadAttempt(IDS.customer)).toBeNull()
	})

	it('preserves the original request ID', () => {
		const attempt = createCheckoutAttempt()

		saveAttempt(IDS.customer, attempt)

		expect(loadAttempt(IDS.customer)).toEqual(attempt)
	})

	it('isolates attempts by authenticated user', () => {
		saveAttempt(IDS.customer, createCheckoutAttempt())

		expect(loadAttempt(IDS.other)).toBeNull()
	})

	it('preserves checkout origin', () => {
		saveAttempt(IDS.customer, createCheckoutAttempt('history'))

		expect(loadAttempt(IDS.customer)?.origin).toBe('history')
	})

	it('removes a completed local attempt', () => {
		saveAttempt(IDS.customer, createCheckoutAttempt())

		removeAttempt(IDS.customer)

		expect(loadAttempt(IDS.customer)).toBeNull()
	})

	it('rejects corrupted storage', () => {
		sessionStorage.setItem(STORAGE_KEY, '{invalid-json')

		expect(() => {
			loadAttempt(IDS.customer)
		}).toThrow()
	})

	it.each([
		{ requestId: 'invalid-id' },
		{ estimatedAmount: 0 },
		{ sessionId: 'cs_live_invalid' },
		{ paymentId: null },
		{ orderId: null },
		{ checkoutStarted: false },
		{ origin: 'invalid-origin' },
		{ items: [] },
	])('rejects invalid checkout data: %j', (changes) => {
		sessionStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				...createCheckoutAttempt(),
				...changes,
			}),
		)

		expect(() => {
			loadAttempt(IDS.customer)
		}).toThrow()
	})

	it('rejects duplicated product lines', () => {
		const attempt = createCheckoutAttempt()

		sessionStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				...attempt,

				items: [...attempt.items, ...attempt.items],
			}),
		)

		expect(() => {
			loadAttempt(IDS.customer)
		}).toThrow()
	})
})

describe('Checkout item comparison', () => {
	const first = {
		productId: IDS.product,
		quantity: 1,
	}

	const second = {
		productId: IDS.otherProduct,
		quantity: 2,
	}

	it('matches identical items regardless of order', () => {
		expect(sameItems([first, second], [second, first])).toBe(true)
	})

	it('detects changed quantities', () => {
		expect(sameItems([first], [{ ...first, quantity: 2 }])).toBe(false)
	})

	it('detects changed products', () => {
		expect(sameItems([first], [second])).toBe(false)
	})
})
