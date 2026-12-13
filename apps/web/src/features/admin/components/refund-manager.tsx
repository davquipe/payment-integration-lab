import { useRef, useState } from 'react'

import type { FormEvent } from 'react'

import { RefreshCw, RotateCcw } from 'lucide-react'

import {
	useGetRefundSummaryQuery,
	useCreateRefundMutation,
	useReconcileRefundMutation,
} from '../api/admin-orders-api'

import { OrderStatus } from '../../orders/components/order-status'

import { formatOrderDate } from '../../orders/utils/order.utils'

import { formatCurrency } from '../../../shared/utils/currency'

import { centsToPrice, priceToCents } from '../utils/product-price'

import {
	loadRefundAttempt,
	saveRefundAttempt,
	removeRefundAttempt,
} from '../utils/refund.storage'

import type {
	AdminOrderPayment,
	CreateRefundPayload,
	Refund,
	RefundReason,
} from '../types/admin-orders.types'

interface RefundManagerProps {
	userId: string
	orderId: string
	payment: AdminOrderPayment
}

interface InitialAttempt {
	attempt: CreateRefundPayload | null
	storageError: boolean
}

const REASONS: Record<RefundReason, string> = {
	requested_by_customer: 'Requested by customer',
	duplicate: 'Duplicate payment',
}

function readInitialAttempt(userId: string, paymentId: string): InitialAttempt {
	try {
		return {
			attempt: loadRefundAttempt(userId, paymentId),
			storageError: false,
		}
	} catch {
		return {
			attempt: null,
			storageError: true,
		}
	}
}

function canReconcile(refund: Refund): boolean {
	return (
		refund.status === 'REQUESTED' ||
		refund.status === 'PENDING' ||
		refund.status === 'REQUIRES_ACTION'
	)
}

export function RefundManager({
	userId,
	orderId,
	payment,
}: RefundManagerProps) {
	const [initial] = useState(() => readInitialAttempt(userId, payment.id))

	const [attempt, setAttempt] = useState<CreateRefundPayload | null>(
		initial.attempt,
	)

	const [amount, setAmount] = useState(
		initial.attempt ? centsToPrice(initial.attempt.amount) : '',
	)

	const [reason, setReason] = useState<RefundReason>(
		initial.attempt?.reason ?? 'requested_by_customer',
	)

	const [error, setError] = useState<string | null>(null)

	const [notice, setNotice] = useState<string | null>(null)

	const [working, setWorking] = useState(false)

	const lockRef = useRef(false)

	const query = useGetRefundSummaryQuery(payment.id, {
		pollingInterval: 15000,
		skipPollingIfUnfocused: true,
		refetchOnMountOrArgChange: true,
		refetchOnFocus: true,
		refetchOnReconnect: true,
	})

	const [createRefund] = useCreateRefundMutation()

	const [reconcileRefund] = useReconcileRefundMutation()

	const summary = query.currentData

	const verifiedSummary =
		summary !== undefined &&
		!query.isError &&
		summary.paymentId === payment.id &&
		summary.currency === payment.currency &&
		summary.originalAmount === payment.amount

	const registeredRefund = attempt
		? summary?.refunds.find(
				(refund) => refund.requestId === attempt.requestId,
			)
		: undefined

	const registeredMatches =
		attempt !== null &&
		registeredRefund !== undefined &&
		registeredRefund.paymentId === payment.id &&
		registeredRefund.amount === attempt.amount &&
		registeredRefund.reason === attempt.reason

	const busy = working || query.isFetching

	const cents = priceToCents(amount)

	const validAmount =
		verifiedSummary &&
		Number.isSafeInteger(cents) &&
		cents > 0 &&
		cents <= summary.availableAmount

	const canCreate =
		verifiedSummary &&
		payment.status === 'SUCCEEDED' &&
		payment.currency === 'usd' &&
		summary.availableAmount > 0 &&
		!initial.storageError &&
		attempt === null

	function finishLocalAttempt(): void {
		removeRefundAttempt(userId, payment.id)

		setAttempt(null)
		setAmount('')
		setReason('requested_by_customer')
	}

	async function sendRefund(payload: CreateRefundPayload): Promise<void> {
		try {
			await createRefund({
				orderId,
				paymentId: payment.id,
				body: payload,
			}).unwrap()
		} catch {
			setError(
				'Refund outcome is not confirmed. Retry the saved request without changing its amount or reason.',
			)

			return
		}

		setNotice('Refund request accepted. Check its current status below.')

		try {
			finishLocalAttempt()
		} catch {
			setError(
				'The request was accepted, but its local reference could not be cleared. Refresh and review the registered refund.',
			)
		}
	}

	async function handleCreate(
		event: FormEvent<HTMLFormElement>,
	): Promise<void> {
		event.preventDefault()

		if (lockRef.current || !canCreate || !validAmount || busy) {
			return
		}

		lockRef.current = true
		setWorking(true)
		setError(null)
		setNotice(null)

		try {
			const fresh = await query.refetch().unwrap()

			if (
				fresh.paymentId !== payment.id ||
				fresh.currency !== payment.currency ||
				fresh.originalAmount !== payment.amount ||
				cents > fresh.availableAmount
			) {
				setError(
					'The available refund balance has changed. Review it before continuing.',
				)

				return
			}

			const confirmed = window.confirm(
				`Confirm sandbox refund of ${formatCurrency(
					cents,
					payment.currency,
				)}?\n\nReason: ${REASONS[reason]}`,
			)

			if (!confirmed) {
				return
			}

			const existing = loadRefundAttempt(userId, payment.id)

			if (existing) {
				setAttempt(existing)

				setError(
					'A saved refund request already exists. Review it before continuing.',
				)

				return
			}

			const payload: CreateRefundPayload = {
				requestId: crypto.randomUUID(),
				amount: cents,
				reason,
			}

			saveRefundAttempt(userId, payment.id, payload)

			setAttempt(payload)

			await sendRefund(payload)
		} catch {
			setError(
				'Unable to verify or safely prepare the refund. No new request should be issued until this is resolved.',
			)
		} finally {
			lockRef.current = false
			setWorking(false)
		}
	}

	async function handleRetry(): Promise<void> {
		if (
			lockRef.current ||
			!attempt ||
			busy ||
			!verifiedSummary ||
			initial.storageError ||
			registeredRefund
		) {
			return
		}

		if (
			!window.confirm(
				`Retry the saved refund of ${formatCurrency(
					attempt.amount,
					payment.currency,
				)} using the original request ID?`,
			)
		) {
			return
		}

		lockRef.current = true
		setWorking(true)
		setError(null)
		setNotice(null)

		try {
			await sendRefund(attempt)
		} finally {
			lockRef.current = false
			setWorking(false)
		}
	}

	function handleRegisteredRefund(): void {
		if (busy || lockRef.current || !verifiedSummary || !registeredMatches) {
			return
		}

		try {
			finishLocalAttempt()

			setError(null)

			setNotice(
				'Existing refund recovered. Follow its status in the refund history.',
			)
		} catch {
			setError('Unable to clear the saved refund reference.')
		}
	}

	async function handleReconcile(refund: Refund): Promise<void> {
		if (
			lockRef.current ||
			busy ||
			!verifiedSummary ||
			refund.paymentId !== payment.id ||
			!canReconcile(refund)
		) {
			return
		}

		lockRef.current = true
		setWorking(true)
		setError(null)
		setNotice(null)

		try {
			await reconcileRefund({
				orderId,
				paymentId: payment.id,
				refundId: refund.id,
			}).unwrap()

			setNotice(
				'Refund synchronization completed. Review its updated status.',
			)
		} catch {
			setError(
				'Unable to reconcile the refund. Do not create another refund for the same request.',
			)
		} finally {
			lockRef.current = false
			setWorking(false)
		}
	}

	return (
		<div className="ao__stack">
			<article className="ao__panel" aria-busy={busy}>
				<header className="ao__heading">
					<h2>Financial summary</h2>

					<button
						type="button"
						className="btn btn--secondary"
						disabled={busy}
						onClick={() => {
							void query.refetch()
						}}>
						<RefreshCw size={16} />
						Refresh
					</button>
				</header>

				{query.isError ? (
					<p className="ao__error" role="alert">
						Unable to retrieve refund information.
					</p>
				) : !summary ? (
					<p role="status">Loading financial information...</p>
				) : !verifiedSummary ? (
					<p className="ao__error" role="alert">
						Financial information does not match this payment.
					</p>
				) : (
					<>
						<div>
							<OrderStatus
								status={
									summary.financialStatus === 'NOT_REFUNDED'
										? 'PAID'
										: summary.financialStatus
								}
							/>
						</div>

						<dl className="ao__details">
							<div>
								<dt>Original payment</dt>
								<dd>
									{formatCurrency(
										summary.originalAmount,
										summary.currency,
									)}
								</dd>
							</div>

							<div>
								<dt>Confirmed refunds</dt>
								<dd>
									{formatCurrency(
										summary.refundedAmount,
										summary.currency,
									)}
								</dd>
							</div>

							<div>
								<dt>Available to refund</dt>
								<dd>
									{formatCurrency(
										summary.availableAmount,
										summary.currency,
									)}
								</dd>
							</div>

							<div className="ao__total">
								<dt>Net payment</dt>
								<dd>
									{formatCurrency(
										summary.netAmount,
										summary.currency,
									)}
								</dd>
							</div>
						</dl>
					</>
				)}
			</article>

			<article className="ao__panel">
				<h2>Issue refund</h2>

				{initial.storageError ? (
					<p className="ao__error" role="alert">
						Saved refund information is invalid or unavailable.
						Resolve the existing request before continuing.
					</p>
				) : attempt ? (
					<div className="ao__stack">
						<div className="ao__notice">
							<strong>Saved refund request</strong>

							<p>
								Amount:{' '}
								{formatCurrency(
									attempt.amount,
									payment.currency,
								)}
							</p>

							<p>Reason: {REASONS[attempt.reason]}</p>

							<p className="ao__reference">
								Request ID: {attempt.requestId}
							</p>
						</div>

						{registeredRefund ? (
							registeredMatches ? (
								<button
									type="button"
									className="btn btn--secondary"
									disabled={busy || !verifiedSummary}
									onClick={handleRegisteredRefund}>
									Track registered refund
								</button>
							) : (
								<p className="ao__error" role="alert">
									The registered refund does not match the
									saved request.
								</p>
							)
						) : (
							<button
								type="button"
								className="btn btn--secondary"
								disabled={busy || !verifiedSummary}
								onClick={() => {
									void handleRetry()
								}}>
								<RotateCcw size={16} />
								Retry saved request
							</button>
						)}
					</div>
				) : canCreate ? (
					<form
						className="ao__refund-form"
						onSubmit={(event) => {
							void handleCreate(event)
						}}>
						<div className="ao__field">
							<label htmlFor="refund-amount">Amount (USD)</label>

							<input
								id="refund-amount"
								type="text"
								inputMode="decimal"
								placeholder="0.00"
								maxLength={9}
								value={amount}
								disabled={busy}
								onChange={(event) => {
									setAmount(event.target.value)
								}}
							/>

							<button
								type="button"
								className="btn btn--secondary"
								disabled={busy}
								onClick={() => {
									setAmount(
										centsToPrice(summary.availableAmount),
									)
								}}>
								Refund maximum available
							</button>

							{amount && !validAmount && (
								<span className="ao__error" role="alert">
									Enter a valid amount within the available
									refund balance.
								</span>
							)}
						</div>

						<div className="ao__field">
							<label htmlFor="refund-reason">Reason</label>

							<select
								id="refund-reason"
								value={reason}
								disabled={busy}
								onChange={(event) => {
									setReason(
										event.target.value === 'duplicate'
											? 'duplicate'
											: 'requested_by_customer',
									)
								}}>
								<option value="requested_by_customer">
									Requested by customer
								</option>

								<option value="duplicate">
									Duplicate payment
								</option>
							</select>
						</div>

						<p className="ao__muted">
							The request will be submitted to Stripe Sandbox
							after confirmation.
						</p>

						<button
							type="submit"
							className="btn btn--primary"
							disabled={busy || !validAmount}>
							{working ? 'Processing...' : 'Review refund'}
						</button>
					</form>
				) : (
					<p className="ao__muted">
						{verifiedSummary && summary.availableAmount === 0
							? 'No refundable balance is currently available.'
							: 'Refunds are currently unavailable for this payment.'}
					</p>
				)}

				{error && (
					<p className="ao__error" role="alert">
						{error}
					</p>
				)}

				{notice && (
					<p className="ao__notice" role="status">
						{notice}
					</p>
				)}
			</article>

			<article className="ao__panel">
				<h2>Refund history</h2>

				{!verifiedSummary ? (
					<p className="ao__muted">Refund history is unavailable.</p>
				) : summary.refunds.length === 0 ? (
					<p className="ao__muted">No refunds recorded.</p>
				) : (
					<div className="ao__stack">
						{summary.refunds.map((refund) => (
							<div key={refund.id} className="ao__refund">
								<header>
									<strong>
										{formatCurrency(
											refund.amount,
											refund.currency,
										)}
									</strong>

									<OrderStatus status={refund.status} />
								</header>

								<p className="ao__muted">
									{REASONS[refund.reason]}
									{' · '}
									{formatOrderDate(refund.createdAt)}
								</p>

								<p className="ao__reference">
									{refund.stripeRefundId ?? refund.id}
								</p>

								{refund.failureReason && (
									<p className="ao__error">
										{refund.failureReason}
									</p>
								)}

								{canReconcile(refund) && (
									<button
										type="button"
										className="btn btn--secondary"
										disabled={busy}
										onClick={() => {
											void handleReconcile(refund)
										}}>
										<RefreshCw size={16} />
										Reconcile refund
									</button>
								)}
							</div>
						))}
					</div>
				)}
			</article>
		</div>
	)
}
