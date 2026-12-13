import { isUuidV4 } from '../../../shared/utils/uuid'

import { MAX_PRODUCT_AMOUNT } from './product-price'

import type { CreateRefundPayload } from '../types/admin-orders.types'

interface RefundAttempt extends CreateRefundPayload {
	version: 1
}

function storageKey(userId: string, paymentId: string): string {
	return `nexus.refund.v1.${userId}.${paymentId}`
}

function isRefundAttempt(value: unknown): value is RefundAttempt {
	if (typeof value !== 'object' || value === null) {
		return false
	}

	const attempt = value as Record<string, unknown>

	return (
		attempt.version === 1 &&
		isUuidV4(attempt.requestId) &&
		typeof attempt.amount === 'number' &&
		Number.isSafeInteger(attempt.amount) &&
		attempt.amount >= 1 &&
		attempt.amount <= MAX_PRODUCT_AMOUNT &&
		(attempt.reason === 'requested_by_customer' ||
			attempt.reason === 'duplicate')
	)
}

export function loadRefundAttempt(
	userId: string,
	paymentId: string,
): CreateRefundPayload | null {
	const raw = sessionStorage.getItem(storageKey(userId, paymentId))

	if (raw === null) {
		return null
	}

	const value: unknown = JSON.parse(raw)

	if (!isRefundAttempt(value)) {
		throw new Error('Invalid saved refund request')
	}

	return {
		requestId: value.requestId,
		amount: value.amount,
		reason: value.reason,
	}
}

export function saveRefundAttempt(
	userId: string,
	paymentId: string,
	payload: CreateRefundPayload,
): void {
	const attempt: RefundAttempt = {
		version: 1,
		...payload,
	}

	if (!isRefundAttempt(attempt)) {
		throw new Error('Invalid refund request')
	}

	sessionStorage.setItem(
		storageKey(userId, paymentId),
		JSON.stringify(attempt),
	)
}

export function removeRefundAttempt(userId: string, paymentId: string): void {
	sessionStorage.removeItem(storageKey(userId, paymentId))
}
