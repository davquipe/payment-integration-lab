import { RefreshCw } from 'lucide-react'

import { useGetAdminDashboardQuery } from '../../features/admin/api/admin-api'

import { OrderStatus } from '../../features/orders/components/order-status'

import {
	formatOrderDate,
	formatOrderReference,
} from '../../features/orders/utils/order.utils'

import { formatCurrency } from '../../shared/utils/currency'

import type { OrderStatus as OrderState } from '../../features/orders/types/order.types'

import '../../features/orders/components/orders.scss'
import './admin-page.scss'

const ORDER_STATES = [
	'PAID',
	'PENDING',
	'CANCELLED',
	'EXPIRED',
] as const satisfies readonly OrderState[]

const numberFormatter = new Intl.NumberFormat('en-US')

interface MetricCardProps {
	label: string
	value: string
	description: string
}

function MetricCard({ label, value, description }: MetricCardProps) {
	return (
		<article className="dashboard__metric">
			<span>{label}</span>
			<strong>{value}</strong>
			<p>{description}</p>
		</article>
	)
}

export function AdminPage() {
	const {
		currentData: data,
		isFetching,
		isError,
		refetch,
	} = useGetAdminDashboardQuery(undefined, {
		refetchOnMountOrArgChange: true,
		refetchOnFocus: true,
		refetchOnReconnect: true,
	})

	return (
		<section className="dashboard" aria-busy={isFetching}>
			<header className="dashboard__heading">
				<div>
					<span className="dashboard__eyebrow">
						BUSINESS WORKSPACE
					</span>

					<h1>Overview</h1>

					<p>Monitor your store and financial performance.</p>
				</div>

				<button
					type="button"
					className="btn btn--secondary"
					disabled={isFetching}
					onClick={() => {
						void refetch()
					}}>
					<RefreshCw size={16} />

					{isFetching ? 'Refreshing...' : 'Refresh'}
				</button>
			</header>

			{isError ? (
				<div className="dashboard__message" role="alert">
					<h2>Unable to load dashboard.</h2>

					<p>Check your connection and administrator session.</p>
				</div>
			) : !data ? (
				<div
					className="dashboard__metrics"
					role="status"
					aria-label="Loading dashboard">
					{['gross', 'orders', 'refunded', 'net'].map((id) => (
						<div
							key={id}
							className="dashboard__skeleton"
							aria-hidden="true"
						/>
					))}
				</div>
			) : (
				<>
					<div className="dashboard__metrics">
						<MetricCard
							label="Gross payments"
							value={formatCurrency(
								data.payments.grossAmount,
								data.currency,
							)}
							description={`${numberFormatter.format(
								data.payments.succeededCount,
							)} successful payments`}
						/>

						<MetricCard
							label="Total orders"
							value={numberFormatter.format(data.orders.total)}
							description={`${numberFormatter.format(
								data.orders.byStatus.PENDING,
							)} pending orders`}
						/>

						<MetricCard
							label="Refunded amount"
							value={formatCurrency(
								data.payments.refundedAmount,
								data.currency,
							)}
							description="Confirmed refunds"
						/>

						<MetricCard
							label="Net payments"
							value={formatCurrency(
								data.payments.netAmount,
								data.currency,
							)}
							description="Payments minus refunds"
						/>
					</div>

					<div className="dashboard__grid">
						<article className="dashboard__panel">
							<header className="dashboard__panel-head">
								<div>
									<h2>Order distribution</h2>
									<p>All-time order status</p>
								</div>

								<strong>
									{numberFormatter.format(data.orders.total)}
								</strong>
							</header>

							{data.orders.total > 0 ? (
								<div
									className="dashboard__distribution"
									aria-hidden="true">
									{ORDER_STATES.map((status) => {
										const count =
											data.orders.byStatus[status]

										const percentage =
											(count / data.orders.total) * 100

										return count > 0 ? (
											<span
												key={status}
												className={
													`dashboard__segment ` +
													`dashboard__segment--${status.toLowerCase()}`
												}
												style={{
													width: `${percentage}%`,
												}}
											/>
										) : null
									})}
								</div>
							) : (
								<p className="dashboard__muted">
									No orders available.
								</p>
							)}

							<div className="dashboard__legend">
								{ORDER_STATES.map((status) => (
									<div
										key={status}
										className="dashboard__legend-item">
										<OrderStatus status={status} />

										<strong>
											{numberFormatter.format(
												data.orders.byStatus[status],
											)}
										</strong>
									</div>
								))}
							</div>
						</article>

						<article className="dashboard__panel">
							<header className="dashboard__panel-head">
								<div>
									<h2>Store catalog</h2>
									<p>Product availability</p>
								</div>

								<strong>
									{numberFormatter.format(
										data.products.total,
									)}
								</strong>
							</header>

							<dl className="dashboard__catalog">
								<div>
									<dt>Active products</dt>
									<dd>{data.products.active}</dd>
								</div>

								<div>
									<dt>Inactive products</dt>
									<dd>{data.products.inactive}</dd>
								</div>

								<div>
									<dt>Pending payments</dt>
									<dd>{data.payments.pendingCount}</dd>
								</div>
							</dl>
						</article>
					</div>

					<article className="dashboard__panel">
						<header className="dashboard__panel-head">
							<div>
								<h2>Recent orders</h2>

								<p>Latest transactions across your store.</p>
							</div>
						</header>

						{data.recentOrders.length === 0 ? (
							<p className="dashboard__muted">
								No recent orders.
							</p>
						) : (
							<div className="dashboard__table-wrap">
								<table className="dashboard__table">
									<thead>
										<tr>
											<th scope="col">Order</th>
											<th scope="col">Date</th>
											<th scope="col">Status</th>
											<th scope="col">Amount</th>
										</tr>
									</thead>

									<tbody>
										{data.recentOrders.map((order) => (
											<tr key={order.id}>
												<td>
													<strong>
														#
														{formatOrderReference(
															order.id,
														)}
													</strong>
												</td>

												<td>
													{formatOrderDate(
														order.createdAt,
													)}
												</td>

												<td>
													<OrderStatus
														status={order.status}
													/>
												</td>

												<td>
													<strong>
														{formatCurrency(
															order.totalAmount,
															order.currency,
														)}
													</strong>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						)}
					</article>

					<footer className="dashboard__footer">
						Last synchronized: {formatOrderDate(data.generatedAt)}
					</footer>
				</>
			)}
		</section>
	)
}
