import { useRef, useState } from 'react'

import { Link, useNavigate, useParams } from 'react-router'

import { ArrowLeft, RefreshCw, CreditCard, Package } from 'lucide-react'

import { skipToken } from '@reduxjs/toolkit/query'

import { useAppSelector } from '../../app/store/hooks'

import { useGetOrderDetailsQuery } from '../../features/orders/api/orders-api'

import { useReconcilePaymentMutation } from '../../features/payments/api/payments-api'

import { OrderStatus } from '../../features/orders/components/order-status'

import {
	formatOrderDate,
	formatOrderReference,
} from '../../features/orders/utils/order.utils'

import { resumeCheckout } from '../../features/orders/utils/resume-checkout'

import { isUuidV4 } from '../../shared/utils/uuid'

import { formatCurrency } from '../../shared/utils/currency'

import '../../features/orders/components/orders.scss'

export function OrderDetailPage() {
	const { id } = useParams<'id'>()

	const navigate = useNavigate()

	const userId = useAppSelector((state) => state.auth.user?.id)

	const [error, setError] = useState<string | null>(null)

	const lockRef = useRef(false)

	const validId = isUuidV4(id)

	const query = useGetOrderDetailsQuery(
		validId ? id.toLowerCase() : skipToken,
		{
			refetchOnMountOrArgChange: true,
			refetchOnFocus: true,
			refetchOnReconnect: true,
		},
	)

	const [reconcile, { isLoading }] = useReconcilePaymentMutation()

	const details = query.currentData

	const notFound =
		!validId ||
		(query.error && 'status' in query.error && query.error.status === 404)

	async function handleReconcile(): Promise<void> {
		if (
			lockRef.current ||
			!details?.payment ||
			details.order.userId !== userId ||
			details.payment.status !== 'PENDING'
		) {
			return
		}

		lockRef.current = true
		setError(null)

		try {
			await reconcile(details.payment.id).unwrap()

			await query.refetch().unwrap()
		} catch {
			setError('Unable to verify the payment. Please try again.')
		} finally {
			lockRef.current = false
		}
	}

	function handleResume(): void {
		if (
			!details ||
			!userId ||
			lockRef.current ||
			isLoading ||
			query.isFetching ||
			query.isError
		) {
			return
		}

		setError(null)

		try {
			resumeCheckout(userId, details)

			void navigate('/checkout')
		} catch (error: unknown) {
			setError(
				error instanceof Error
					? error.message
					: 'Unable to resume checkout.',
			)
		}
	}

	if (notFound) {
		return (
			<section className="container page">
				<h1 className="page__title">Order not found</h1>

				<div>
					<Link to="/orders" className="btn btn--secondary">
						Back to orders
					</Link>
				</div>
			</section>
		)
	}

	if (query.isError) {
		return (
			<section className="container page">
				<p role="alert">Unable to retrieve order details.</p>

				<div>
					<button
						type="button"
						className="btn btn--secondary"
						disabled={query.isFetching}
						onClick={() => {
							void query.refetch()
						}}>
						Try again
					</button>
				</div>
			</section>
		)
	}

	if (!details) {
		return (
			<section className="container page">
				<p role="status">Loading order...</p>
			</section>
		)
	}

	const { order, payment, refunds, financial } = details

	if (order.userId !== userId) {
		return null
	}

	const canResume =
		order.status === 'PENDING' &&
		(payment === null || payment.status === 'PENDING')

	const canReconcile =
		order.status === 'PENDING' && payment?.status === 'PENDING'

	const busy = isLoading || query.isFetching

	return (
		<section className="container page orders">
			<Link to="/orders" className="orders__back">
				<ArrowLeft size={16} />
				Back to orders
			</Link>

			<header className="orders__heading">
				<div>
					<h1 className="page__title">
						Order #{formatOrderReference(order.id)}
					</h1>

					<p className="page__desc">
						Placed on {formatOrderDate(order.createdAt)}
					</p>
				</div>

				<OrderStatus status={order.status} />
			</header>

			{error && (
				<div className="orders__error" role="alert">
					<p>{error}</p>

					<Link to="/checkout">Review saved checkout</Link>
				</div>
			)}

			<div className="orders__grid" aria-busy={busy}>
				<div className="orders__list">
					<article className="orders__card">
						<h2>Order items</h2>

						{order.items.map((item) => (
							<div key={item.id} className="orders__item">
								<div className="orders__visual">
									<Package size={28} strokeWidth={1} />
								</div>

								<div>
									<h3>{item.productName}</h3>

									<p className="orders__muted">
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
						))}
					</article>

					<article className="orders__card">
						<h2>Payment information</h2>

						{payment ? (
							<dl className="orders__details">
								<div>
									<dt>Payment method</dt>
									<dd>Stripe Checkout</dd>
								</div>

								<div>
									<dt>Payment status</dt>
									<dd>
										<OrderStatus status={payment.status} />
									</dd>
								</div>

								<div>
									<dt>Payment reference</dt>
									<dd>{payment.id}</dd>
								</div>

								<div>
									<dt>Paid at</dt>

									<dd>
										{payment.paidAt
											? formatOrderDate(payment.paidAt)
											: 'Not confirmed'}
									</dd>
								</div>
							</dl>
						) : (
							<p className="orders__muted">
								No payment session created.
							</p>
						)}
					</article>

					<article className="orders__card">
						<h2>Refund history</h2>

						{refunds.length === 0 ? (
							<p className="orders__muted">
								No refunds recorded.
							</p>
						) : (
							refunds.map((refund) => (
								<div key={refund.id} className="orders__refund">
									<div>
										<strong>
											{formatCurrency(
												refund.amount,
												refund.currency,
											)}
										</strong>

										<p className="orders__muted">
											{formatOrderDate(refund.createdAt)}
										</p>
									</div>

									<OrderStatus status={refund.status} />
								</div>
							))
						)}
					</article>

					<article className="orders__card">
						<h2>Order reference</h2>
						<p className="orders__reference">{order.id}</p>
					</article>
				</div>

				<aside className="orders__summary">
					<h2>Financial summary</h2>

					<div>
						<OrderStatus status={financial.status} />
					</div>

					<dl className="orders__details">
						<div>
							<dt>Order total</dt>

							<dd>
								{formatCurrency(
									order.totalAmount,
									order.currency,
								)}
							</dd>
						</div>

						<div>
							<dt>Amount paid</dt>

							<dd>
								{formatCurrency(
									financial.paidAmount,
									financial.currency,
								)}
							</dd>
						</div>

						<div>
							<dt>Refunded</dt>

							<dd>
								{formatCurrency(
									financial.refundedAmount,
									financial.currency,
								)}
							</dd>
						</div>

						<div className="orders__total">
							<dt>Net paid</dt>

							<dd>
								{formatCurrency(
									financial.netPaidAmount,
									financial.currency,
								)}
							</dd>
						</div>
					</dl>

					{canResume && (
						<button
							type="button"
							className="btn btn--primary"
							disabled={busy}
							onClick={handleResume}>
							<CreditCard size={18} />
							Resume payment
						</button>
					)}

					{canReconcile && (
						<button
							type="button"
							className="btn btn--secondary"
							disabled={busy}
							onClick={() => {
								void handleReconcile()
							}}>
							<RefreshCw size={16} />

							{isLoading ? 'Verifying...' : 'Verify payment'}
						</button>
					)}

					<button
						type="button"
						className="btn btn--secondary"
						disabled={busy}
						onClick={() => {
							void query.refetch()
						}}>
						Refresh details
					</button>

					<Link to="/products" className="btn btn--secondary">
						Continue shopping
					</Link>
				</aside>
			</div>
		</section>
	)
}
