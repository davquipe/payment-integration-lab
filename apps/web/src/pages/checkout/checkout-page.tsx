import { useRef, useState } from 'react'

import { Link } from 'react-router'

import {
	ArrowLeft,
	AlertTriangle,
	ShieldCheck,
	LockKeyhole,
	CreditCard,
} from 'lucide-react'

import { skipToken } from '@reduxjs/toolkit/query'

import { useAppSelector } from '../../app/store/hooks'

import { store } from '../../app/store/store'

import { useCart } from '../../features/cart/hooks/use-cart'

import {
	useCreateOrderMutation,
	useGetOrderQuery,
} from '../../features/orders/api/orders-api'

import { useCreateCheckoutSessionMutation } from '../../features/payments/api/payments-api'

import {
	loadAttempt,
	saveAttempt,
	removeAttempt,
	sameItems,
} from '../../features/checkout/utils/checkout.storage'

import { getAuthError } from '../../features/auth/utils/auth.utils'

import { formatCurrency } from '../../shared/utils/currency'

import { isUuidV4 } from '../../shared/utils/uuid'

import type { AuthUser } from '../../features/auth/types/auth.types'

import type { CheckoutAttempt } from '../../features/checkout/types/checkout.types'

import type { Order } from '../../features/orders/types/order.types'

import './checkout-page.scss'

interface CheckoutContentProps {
	user: AuthUser
}

function readCheckout(userId: string) {
	try {
		return {
			attempt: loadAttempt(userId),
			error: null,
		}
	} catch {
		return {
			attempt: null,
			error: 'Unable to recover your saved checkout.',
		}
	}
}

function matchesOrder(
	order: Order,
	attempt: CheckoutAttempt,
	userId: string,
): boolean {
	return (
		isUuidV4(order.id) &&
		order.userId === userId &&
		order.requestId === attempt.requestId &&
		order.currency === 'usd' &&
		(attempt.orderId === null || order.id === attempt.orderId) &&
		sameItems(order.items, attempt.items)
	)
}

function checkoutError(error: unknown): string {
	if (
		typeof error === 'object' &&
		error !== null &&
		'status' in error &&
		error.status === 409
	) {
		return (
			'The order or payment session is no longer ' +
			'available. Check its current status before retrying.'
		)
	}

	return error instanceof Error ? error.message : getAuthError(error)
}

export function CheckoutPage() {
	const user = useAppSelector((state) => state.auth.user)

	return user ? <CheckoutContent key={user.id} user={user} /> : null
}

function CheckoutContent({ user }: CheckoutContentProps) {
	const cart = useCart()

	const [initial] = useState(() => readCheckout(user.id))

	const [attempt, setAttempt] = useState<CheckoutAttempt | null>(
		initial.attempt,
	)

	const [error, setError] = useState<string | null>(initial.error)

	const [busy, setBusy] = useState(false)

	const busyRef = useRef(false)

	const [createOrder] = useCreateOrderMutation()

	const [createCheckoutSession] = useCreateCheckoutSessionMutation()

	const orderQuery = useGetOrderQuery(attempt?.orderId ?? skipToken, {
		refetchOnMountOrArgChange: true,
		refetchOnFocus: true,
	})

	const order = orderQuery.currentData

	const orderValid =
		order !== undefined &&
		attempt !== null &&
		matchesOrder(order, attempt, user.id)

	const cartChanged =
		attempt !== null && !sameItems(attempt.items, cart.lines)

	const priceChanged =
		orderValid && order.totalAmount !== attempt.estimatedAmount

	function persist(next: CheckoutAttempt): void {
		saveAttempt(user.id, next)
		setAttempt(next)
	}

	async function handleCreateOrder(): Promise<void> {
		if (busyRef.current || initial.error || attempt?.orderId) {
			return
		}

		busyRef.current = true
		setBusy(true)
		setError(null)

		try {
			let current = attempt

			if (!current) {
				if (!cart.canCheckout || cart.subtotal === null) {
					throw new Error('Your cart is not ready for checkout.')
				}

				current = {
					version: 1,
					origin: 'cart',
					requestId: crypto.randomUUID(),
					items: cart.lines.map(({ productId, quantity }) => ({
						productId,
						quantity,
					})),
					estimatedAmount: cart.subtotal,
					orderId: null,
					paymentId: null,
					sessionId: null,
					checkoutStarted: false,
				}
			}

			persist(current)

			const created = await createOrder({
				requestId: current.requestId,
				items: current.items,
			}).unwrap()

			if (!matchesOrder(created, current, user.id)) {
				throw new Error(
					'The order response does not match your checkout.',
				)
			}

			persist({
				...current,
				orderId: created.id,
			})
		} catch (error: unknown) {
			setError(checkoutError(error))
		} finally {
			busyRef.current = false
			setBusy(false)
		}
	}

	async function handlePayment(): Promise<void> {
		if (
			busyRef.current ||
			!attempt?.orderId ||
			!order ||
			!orderValid ||
			order.status !== 'PENDING' ||
			orderQuery.isError ||
			orderQuery.isFetching
		) {
			return
		}

		busyRef.current = true
		setBusy(true)
		setError(null)

		try {
			const fresh = await orderQuery.refetch().unwrap()

			if (
				!matchesOrder(fresh, attempt, user.id) ||
				fresh.status !== 'PENDING' ||
				fresh.totalAmount !== order.totalAmount
			) {
				throw new Error('The order has changed. Review it again.')
			}

			const started: CheckoutAttempt = {
				...attempt,
				checkoutStarted: true,
			}

			persist(started)

			const session = await createCheckoutSession({
				orderId: fresh.id,
			}).unwrap()

			if (
				session.orderId !== fresh.id ||
				session.amount !== fresh.totalAmount ||
				session.currency !== fresh.currency ||
				!isUuidV4(session.paymentId) ||
				!session.sessionId.startsWith('cs_test_')
			) {
				throw new Error(
					'The payment session does not match your order.',
				)
			}

			if (
				started.paymentId !== null &&
				started.paymentId !== session.paymentId
			) {
				throw new Error('The payment reference has changed.')
			}

			if (
				started.sessionId !== null &&
				started.sessionId !== session.sessionId
			) {
				throw new Error('The Checkout Session has changed.')
			}

			const url = new URL(session.checkoutUrl)

			if (
				url.origin !== 'https://checkout.stripe.com' ||
				url.username ||
				url.password
			) {
				throw new Error('Invalid Stripe Checkout URL.')
			}

			persist({
				...started,
				paymentId: session.paymentId,
				sessionId: session.sessionId,
			})

			if (store.getState().auth.user?.id !== user.id) {
				throw new Error('Your authentication session has changed.')
			}

			window.location.assign(url.href)
		} catch (error: unknown) {
			setError(checkoutError(error))
		} finally {
			busyRef.current = false
			setBusy(false)
		}
	}

	function handleDiscard(): void {
		if (!attempt || busyRef.current) {
			return
		}

		const terminal =
			orderValid &&
			!orderQuery.isError &&
			(order.status === 'EXPIRED' || order.status === 'CANCELLED')

		if (attempt.checkoutStarted && !terminal) {
			return
		}

		try {
			removeAttempt(user.id)
			setAttempt(null)
			setError(null)
		} catch {
			setError('Unable to remove the saved checkout.')
		}
	}

	if (initial.error) {
		return (
			<section className="container page">
				<h1 className="page__title">Checkout unavailable</h1>

				<p role="alert">{initial.error}</p>

				<p className="page__desc">
					Verify your previous order before starting another payment.
				</p>

				<div>
					<Link to="/cart" className="btn btn--secondary">
						Back to bag
					</Link>
				</div>
			</section>
		)
	}

	if (cart.isEmpty && !attempt) {
		return (
			<section className="container page">
				<h1 className="page__title">Your bag is empty.</h1>

				<div>
					<Link to="/products" className="btn btn--primary">
						Explore products
					</Link>
				</div>
			</section>
		)
	}

	const amount = orderValid
		? order.totalAmount
		: (attempt?.estimatedAmount ?? cart.subtotal)

	const canPay =
		orderValid &&
		order.status === 'PENDING' &&
		!orderQuery.isError &&
		!orderQuery.isFetching &&
		!busy

	const canDiscard =
		attempt !== null &&
		(!attempt.checkoutStarted ||
			(orderValid &&
				!orderQuery.isError &&
				(order.status === 'EXPIRED' || order.status === 'CANCELLED')))

	return (
		<section className="container page checkout">
			<Link to="/cart" className="checkout__back">
				<ArrowLeft size={16} />
				Back to shopping bag
			</Link>

			<div className="checkout__heading">
				<span className="checkout__eyebrow">
					<LockKeyhole size={14} />
					Secure checkout
				</span>

				<h1 className="page__title">Review your order.</h1>

				<p className="page__desc">
					Verify your purchase before proceeding to payment.
				</p>
			</div>

			{error && (
				<p className="checkout__error" role="alert">
					{error}
				</p>
			)}

			{cartChanged && (
				<p className="checkout__notice">
					Your shopping bag has changed. This checkout retains its
					original items.
				</p>
			)}

			{priceChanged && (
				<div className="checkout__notice" role="alert">
					<AlertTriangle size={20} />

					<div>
						<strong>Prices have changed</strong>

						<p>
							Estimated: {formatCurrency(attempt.estimatedAmount)}
							{' · '}
							Current: {formatCurrency(order.totalAmount)}
						</p>
					</div>
				</div>
			)}

			<div className="checkout__grid">
				<div className="checkout__body">
					<article className="checkout__panel">
						<h2>Customer information</h2>

						<strong>{user.name}</strong>
						<p>{user.email}</p>
					</article>

					<article className="checkout__panel">
						<h2>Your items</h2>

						{attempt?.orderId && orderQuery.isError ? (
							<>
								<p role="alert">
									Unable to retrieve your order.
								</p>

								<button
									type="button"
									className="btn btn--secondary"
									disabled={busy || orderQuery.isFetching}
									onClick={() => {
										void orderQuery.refetch()
									}}>
									Refresh order
								</button>
							</>
						) : attempt?.orderId && !order ? (
							<p role="status">Loading your order...</p>
						) : order && !orderValid ? (
							<p role="alert">
								The saved order could not be verified.
							</p>
						) : orderValid ? (
							order.items.map((item) => (
								<div key={item.id} className="checkout__item">
									<div>
										<h3>{item.productName}</h3>

										<p>
											{item.quantity} ×{' '}
											{formatCurrency(
												item.unitAmount,
												order.currency,
											)}
										</p>
									</div>

									<strong>
										{formatCurrency(
											item.totalAmount,
											order.currency,
										)}
									</strong>
								</div>
							))
						) : attempt && cartChanged ? (
							<p>
								Saved checkout with{' '}
								{attempt.items.reduce(
									(total, item) => total + item.quantity,
									0,
								)}{' '}
								items. Create the order to review the original
								products.
							</p>
						) : (
							cart.lines.map((line) => (
								<div
									key={line.productId}
									className="checkout__item">
									<div>
										<h3>
											{line.product?.name ??
												'Product unavailable'}
										</h3>

										<p>Quantity: {line.quantity}</p>
									</div>

									<strong>
										{line.totalAmount === null
											? '—'
											: formatCurrency(line.totalAmount)}
									</strong>
								</div>
							))
						)}
					</article>

					{orderValid && (
						<article className="checkout__panel">
							<h2>Order reference</h2>

							<span className="checkout__reference">
								{order.id}
							</span>

							<p>Status: {order.status}</p>
						</article>
					)}
				</div>

				<aside className="checkout__summary">
					<h2>Order summary</h2>

					<dl className="checkout__totals">
						<div>
							<dt>
								{orderValid
									? 'Order amount'
									: 'Estimated amount'}
							</dt>

							<dd>
								{amount === null ? '—' : formatCurrency(amount)}
							</dd>
						</div>

						<div className="checkout__total">
							<dt>Total</dt>

							<dd>
								{amount === null ? '—' : formatCurrency(amount)}
							</dd>
						</div>
					</dl>

					{!attempt?.orderId ? (
						<button
							type="button"
							className="btn btn--primary"
							disabled={busy || (!attempt && !cart.canCheckout)}
							onClick={() => {
								void handleCreateOrder()
							}}>
							{busy
								? 'Creating order...'
								: attempt
									? 'Retry saved order'
									: 'Create order'}
						</button>
					) : orderValid && order.status === 'PAID' ? (
						<Link
							to="/checkout/success"
							className="btn btn--primary">
							View payment result
						</Link>
					) : (
						<button
							type="button"
							className="btn btn--primary"
							disabled={!canPay}
							onClick={() => {
								void handlePayment()
							}}>
							<CreditCard size={18} />

							{busy
								? 'Preparing payment...'
								: amount === null
									? 'Continue to payment'
									: `Pay ${formatCurrency(amount)}`}
						</button>
					)}

					{attempt?.checkoutStarted && (
						<Link
							to="/checkout/success"
							className="btn btn--secondary">
							Check payment status
						</Link>
					)}

					{canDiscard && (
						<button
							type="button"
							className="btn btn--secondary"
							disabled={busy}
							onClick={handleDiscard}>
							Start over
						</button>
					)}

					<div className="checkout__secure">
						<ShieldCheck size={20} />
						<span>Secured by Stripe</span>
					</div>

					<p className="checkout__note">
						You will be redirected to Stripe's secure payment page.
					</p>
				</aside>
			</div>
		</section>
	)
}
