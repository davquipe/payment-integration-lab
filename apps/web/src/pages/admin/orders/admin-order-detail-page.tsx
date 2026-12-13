import { Link, useParams } from 'react-router'

import { skipToken } from '@reduxjs/toolkit/query'

import { ArrowLeft, RefreshCw } from 'lucide-react'

import { useAppSelector } from '../../../app/store/hooks'

import { useGetAdminOrderQuery } from '../../../features/admin/api/admin-orders-api'

import { RefundManager } from '../../../features/admin/components/refund-manager'

import { OrderStatus } from '../../../features/orders/components/order-status'

import {
	formatOrderDate,
	formatOrderReference,
} from '../../../features/orders/utils/order.utils'

import { formatCurrency } from '../../../shared/utils/currency'

import { isUuidV4 } from '../../../shared/utils/uuid'

import '../../../features/orders/components/orders.scss'
import './admin-orders.scss'

export function AdminOrderDetailPage() {
	const { id } = useParams<'id'>()

	const user = useAppSelector((state) => state.auth.user)

	const validId = isUuidV4(id)

	const query = useGetAdminOrderQuery(
		validId ? id.toLowerCase() : skipToken,
		{
			refetchOnMountOrArgChange: true,
			refetchOnFocus: true,
			refetchOnReconnect: true,
		},
	)

	const details = query.currentData

	const notFound =
		!validId ||
		(query.error && 'status' in query.error && query.error.status === 404)

	if (notFound) {
		return (
			<section className="ao">
				<h1>Order not found</h1>

				<div>
					<Link to="/admin/orders" className="btn btn--secondary">
						Back to orders
					</Link>
				</div>
			</section>
		)
	}

	if (query.isError) {
		return (
			<section className="ao">
				<p className="ao__error" role="alert">
					Unable to retrieve order details.
				</p>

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
			<section className="ao">
				<p role="status">Loading order...</p>
			</section>
		)
	}

	const { order, customer, payment } = details

	return (
		<section className="ao">
			<Link to="/admin/orders" className="ao__back">
				<ArrowLeft size={16} />
				Back to orders
			</Link>

			<header className="ao__heading">
				<div>
					<h1>Order #{formatOrderReference(order.id)}</h1>

					<p>Placed on {formatOrderDate(order.createdAt)}</p>
				</div>

				<div className="ao__actions">
					<OrderStatus status={order.status} />

					<button
						type="button"
						className="btn btn--secondary"
						disabled={query.isFetching}
						onClick={() => {
							void query.refetch()
						}}>
						<RefreshCw size={16} />
						Refresh order
					</button>
				</div>
			</header>

			<div className="ao__grid">
				<div className="ao__stack">
					<article className="ao__panel">
						<h2>Customer information</h2>

						<dl className="ao__details">
							<div>
								<dt>Customer</dt>
								<dd>{customer.name}</dd>
							</div>

							<div>
								<dt>Email</dt>
								<dd>{customer.email}</dd>
							</div>

							<div>
								<dt>Customer ID</dt>
								<dd>{customer.id}</dd>
							</div>
						</dl>
					</article>

					<article className="ao__panel">
						<h2>Order items</h2>

						{order.items.map((item) => (
							<div key={item.id} className="ao__item">
								<div>
									<strong>{item.productName}</strong>

									<p className="ao__muted">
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

						<div className="ao__total">
							<strong>Order total</strong>

							<strong>
								{formatCurrency(
									order.totalAmount,
									order.currency,
								)}
							</strong>
						</div>
					</article>

					<article className="ao__panel">
						<h2>Payment information</h2>

						{payment ? (
							<dl className="ao__details">
								<div>
									<dt>Provider</dt>
									<dd>Stripe Checkout</dd>
								</div>

								<div>
									<dt>Status</dt>
									<dd>
										<OrderStatus status={payment.status} />
									</dd>
								</div>

								<div>
									<dt>Amount</dt>
									<dd>
										{formatCurrency(
											payment.amount,
											payment.currency,
										)}
									</dd>
								</div>

								<div>
									<dt>Paid at</dt>
									<dd>
										{payment.paidAt
											? formatOrderDate(payment.paidAt)
											: 'Not confirmed'}
									</dd>
								</div>

								<div>
									<dt>Payment ID</dt>
									<dd>{payment.id}</dd>
								</div>

								<div>
									<dt>Stripe Payment Intent</dt>
									<dd>
										{payment.stripePaymentIntentId ??
											'Not assigned'}
									</dd>
								</div>

								<div>
									<dt>Checkout Session</dt>
									<dd>
										{payment.stripeCheckoutSessionId ??
											'Not assigned'}
									</dd>
								</div>
							</dl>
						) : (
							<p className="ao__muted">
								No payment has been created.
							</p>
						)}
					</article>

					<article className="ao__panel">
						<h2>Order reference</h2>

						<p className="ao__reference">{order.id}</p>
					</article>
				</div>

				<aside className="ao__stack">
					{user &&
					user.role === 'ADMIN' &&
					order.status === 'PAID' &&
					payment?.status === 'SUCCEEDED' &&
					payment.amount === order.totalAmount &&
					payment.currency === order.currency ? (
						<RefundManager
							key={`${user.id}:${payment.id}`}
							userId={user.id}
							orderId={order.id}
							payment={payment}
						/>
					) : (
						<article className="ao__panel">
							<h2>Refund availability</h2>

							<p className="ao__muted">
								Refunds require a confirmed successful payment
								matching the order.
							</p>
						</article>
					)}
				</aside>
			</div>
		</section>
	)
}
