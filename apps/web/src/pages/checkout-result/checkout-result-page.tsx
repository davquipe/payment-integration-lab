import { useEffect, useRef, useState } from 'react'

import { Link, useNavigate, useSearchParams } from 'react-router'

import { CheckCircle2, Clock, AlertTriangle, RefreshCw } from 'lucide-react'

import { skipToken } from '@reduxjs/toolkit/query'

import { useAppSelector, useAppDispatch } from '../../app/store/hooks'

import { store } from '../../app/store/store'

import {
	ordersApi,
	useGetOrderQuery,
} from '../../features/orders/api/orders-api'

import { useReconcilePaymentMutation } from '../../features/payments/api/payments-api'

import { clearCart } from '../../features/cart/model/cart-slice'

import { selectCartItems } from '../../features/cart/model/cart.selectors'

import {
	loadAttempt,
	removeAttempt,
	sameItems,
} from '../../features/checkout/utils/checkout.storage'

import { getAuthError } from '../../features/auth/utils/auth.utils'

import { formatCurrency } from '../../shared/utils/currency'

import './checkout-result-page.scss'

interface CheckoutResultPageProps {
	mode: 'success' | 'cancel'
}

interface CheckoutResultContentProps extends CheckoutResultPageProps {
	userId: string
}

type FinishDestination = 'products' | 'order'

export function CheckoutResultPage({ mode }: CheckoutResultPageProps) {
	const user = useAppSelector((state) => state.auth.user)

	return user ? (
		<CheckoutResultContent
			key={`${user.id}:${mode}`}
			userId={user.id}
			mode={mode}
		/>
	) : null
}

function CheckoutResultContent({ userId, mode }: CheckoutResultContentProps) {
	const dispatch = useAppDispatch()
	const navigate = useNavigate()

	const [params] = useSearchParams()

	const cartItems = useAppSelector(selectCartItems)

	const [attempt] = useState(() => {
		try {
			return loadAttempt(userId)
		} catch {
			return null
		}
	})

	const [error, setError] = useState<string | null>(null)

	const reconciledPaymentRef = useRef<string | null>(null)

	const reconciliationLockRef = useRef(false)

	const returnedSession = params.get('session_id')

	const sessionMatches =
		returnedSession === null || returnedSession === attempt?.sessionId

	const queryArg = sessionMatches
		? (attempt?.orderId ?? skipToken)
		: skipToken

	const cachedOrder =
		ordersApi.endpoints.getOrder.useQueryState(queryArg).currentData

	const shouldPoll =
		queryArg !== skipToken &&
		(!cachedOrder || cachedOrder.status === 'PENDING')

	const query = useGetOrderQuery(queryArg, {
		pollingInterval: shouldPoll ? 3000 : 0,
		skipPollingIfUnfocused: true,
		refetchOnMountOrArgChange: true,
		refetchOnFocus: true,
		refetchOnReconnect: true,
	})

	const [reconcile, { isLoading }] = useReconcilePaymentMutation()

	const order = query.currentData
	const refetch = query.refetch
	const paymentId = attempt?.paymentId

	const verifiedOrder =
		attempt !== null &&
		order !== undefined &&
		!query.isError &&
		order.id === attempt.orderId &&
		order.userId === userId &&
		order.requestId === attempt.requestId &&
		sameItems(order.items, attempt.items)

	const paid = verifiedOrder && order.status === 'PAID'

	const pending = verifiedOrder && order.status === 'PENDING'

	const terminal =
		verifiedOrder &&
		(order.status === 'EXPIRED' || order.status === 'CANCELLED')

	const preserveCart =
		attempt !== null &&
		(attempt.origin === 'history' || !sameItems(cartItems, attempt.items))

	useEffect(() => {
		if (
			mode !== 'success' ||
			!pending ||
			!paymentId ||
			!sessionMatches ||
			reconciliationLockRef.current ||
			reconciledPaymentRef.current === paymentId
		) {
			return
		}

		reconciledPaymentRef.current = paymentId
		reconciliationLockRef.current = true

		void reconcile(paymentId)
			.unwrap()
			.then(() => refetch().unwrap())
			.catch(() => {
				setError(
					'Automatic payment verification failed. Please try again.',
				)
			})
			.finally(() => {
				reconciliationLockRef.current = false
			})
	}, [mode, pending, paymentId, sessionMatches, reconcile, refetch])

	async function handleReconcile(): Promise<void> {
		if (
			!paymentId ||
			!pending ||
			!sessionMatches ||
			isLoading ||
			reconciliationLockRef.current
		) {
			return
		}

		reconciliationLockRef.current = true

		setError(null)

		try {
			await reconcile(paymentId).unwrap()

			await refetch().unwrap()
		} catch (error: unknown) {
			setError(getAuthError(error))
		} finally {
			reconciliationLockRef.current = false
		}
	}

	async function handleRefresh(): Promise<void> {
		setError(null)

		try {
			await refetch().unwrap()
		} catch (error: unknown) {
			setError(getAuthError(error))
		}
	}

	function handleFinish(destination: FinishDestination): void {
		if (!paid || !attempt?.orderId) {
			return
		}

		setError(null)

		try {
			removeAttempt(userId)

			if (
				attempt.origin !== 'history' &&
				sameItems(store.getState().cart.items, attempt.items)
			) {
				dispatch(clearCart())
			}

			const path =
				destination === 'order'
					? `/orders/${attempt.orderId}`
					: '/products'

			void navigate(path, {
				replace: true,
			})
		} catch {
			setError('Unable to finish the local checkout.')
		}
	}

	if (!attempt?.orderId || !sessionMatches) {
		return (
			<section className="container page">
				<h1 className="page__title">Checkout not found</h1>

				<p className="page__desc">
					This browser tab has no matching saved checkout. Your
					payment may still exist on the server.
				</p>

				<div>
					<Link to="/orders" className="btn btn--primary">
						Find my orders
					</Link>
				</div>

				<div>
					<Link to="/cart" className="btn btn--secondary">
						Back to shopping bag
					</Link>
				</div>
			</section>
		)
	}

	const title = paid
		? 'Payment successful.'
		: query.isError
			? 'Unable to verify payment.'
			: terminal
				? 'Order is no longer active.'
				: mode === 'cancel'
					? 'You left the payment page.'
					: 'Verifying your payment...'

	const description = paid
		? 'Thank you for shopping with Nexus.'
		: query.isError
			? 'We could not retrieve your payment status. Please try again.'
			: terminal
				? 'Return to checkout to start over.'
				: mode === 'cancel'
					? 'Leaving Stripe does not cancel your order.'
					: 'Your purchase will be confirmed by our server.'

	return (
		<section className="container page">
			<article className="payment-result">
				<div
					className={`payment-result__icon ${
						paid
							? 'payment-result__icon--success'
							: 'payment-result__icon--pending'
					}`}>
					{paid ? (
						<CheckCircle2 size={48} strokeWidth={1.5} />
					) : query.isError || terminal ? (
						<AlertTriangle size={48} strokeWidth={1.5} />
					) : (
						<Clock size={48} strokeWidth={1.5} />
					)}
				</div>

				<div className="payment-result__heading" aria-live="polite">
					<h1>{title}</h1>
					<p>{description}</p>
				</div>

				{verifiedOrder && (
					<dl className="payment-result__details">
						<div>
							<dt>Order reference</dt>
							<dd>{order.id}</dd>
						</div>

						<div>
							<dt>Order status</dt>
							<dd>{order.status}</dd>
						</div>

						<div>
							<dt>Order amount</dt>

							<dd>
								{formatCurrency(
									order.totalAmount,
									order.currency,
								)}
							</dd>
						</div>
					</dl>
				)}

				{pending && mode === 'success' && (
					<p className="payment-result__note" role="status">
						{isLoading
							? 'Verifying your payment directly with Stripe...'
							: 'Checking payment status automatically. Do not create another payment.'}
					</p>
				)}

				{!paid && !terminal && (
					<button
						type="button"
						className="btn btn--secondary"
						disabled={query.isFetching || isLoading}
						onClick={() => {
							void handleRefresh()
						}}>
						<RefreshCw size={16} />

						{query.isFetching ? 'Checking...' : 'Refresh status'}
					</button>
				)}

				{pending && paymentId && (
					<button
						type="button"
						className="btn btn--secondary"
						disabled={isLoading}
						onClick={() => {
							void handleReconcile()
						}}>
						{isLoading
							? 'Verifying with Stripe...'
							: 'Verify directly with Stripe'}
					</button>
				)}

				{paid ? (
					<>
						{preserveCart && (
							<p className="payment-result__note">
								Your current shopping bag will be preserved.
							</p>
						)}

						<button
							type="button"
							className="btn btn--primary"
							onClick={() => {
								handleFinish('products')
							}}>
							Continue shopping
						</button>

						<button
							type="button"
							className="btn btn--secondary"
							onClick={() => {
								handleFinish('order')
							}}>
							View order details
						</button>
					</>
				) : (
					<>
						<Link to="/checkout" className="btn btn--secondary">
							{terminal ? 'Back to checkout' : 'Review order'}
						</Link>

						<Link
							to={`/orders/${attempt.orderId}`}
							className="btn btn--secondary">
							View order details
						</Link>
					</>
				)}

				{error && (
					<p role="alert" className="payment-result__error">
						{error}
					</p>
				)}
			</article>
		</section>
	)
}
