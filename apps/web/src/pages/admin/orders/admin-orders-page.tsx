import { useState } from 'react'

import type { FormEvent } from 'react'

import { Link } from 'react-router'

import {
	Search,
	RefreshCw,
	ChevronLeft,
	ChevronRight,
	ChevronRight as DetailsIcon,
} from 'lucide-react'

import { useGetAdminOrdersQuery } from '../../../features/admin/api/admin-orders-api'

import { OrderStatus } from '../../../features/orders/components/order-status'

import {
	formatOrderDate,
	formatOrderReference,
} from '../../../features/orders/utils/order.utils'

import { formatCurrency } from '../../../shared/utils/currency'

import type { AdminOrderStatus } from '../../../features/admin/types/admin-orders.types'

import '../../../features/orders/components/orders.scss'
import './admin-orders.scss'

const PAGE_SIZE = 10
const MAX_PAGE = 10000

const FILTERS: readonly {
	value: AdminOrderStatus
	label: string
}[] = [
	{ value: 'all', label: 'All orders' },
	{ value: 'PAID', label: 'Paid' },
	{ value: 'PENDING', label: 'Pending' },
	{ value: 'CANCELLED', label: 'Cancelled' },
	{ value: 'EXPIRED', label: 'Expired' },
]

export function AdminOrdersPage() {
	const [page, setPage] = useState(1)

	const [searchInput, setSearchInput] = useState('')

	const [search, setSearch] = useState('')

	const [status, setStatus] = useState<AdminOrderStatus>('all')

	const {
		currentData: data,
		isFetching,
		isError,
		refetch,
	} = useGetAdminOrdersQuery(
		{
			page,
			limit: PAGE_SIZE,
			status,
			...(search ? { search } : {}),
		},
		{
			refetchOnMountOrArgChange: true,
			refetchOnFocus: true,
			refetchOnReconnect: true,
		},
	)

	function handleSearch(event: FormEvent<HTMLFormElement>): void {
		event.preventDefault()

		setSearch(searchInput.trim())
		setPage(1)
	}

	function handleFilter(value: AdminOrderStatus): void {
		setStatus(value)
		setPage(1)
	}

	return (
		<section className="ao">
			<header className="ao__heading">
				<div>
					<h1>Orders</h1>
					<p>Manage customer purchases and payments.</p>
				</div>

				<button
					type="button"
					className="btn btn--secondary"
					disabled={isFetching}
					onClick={() => {
						void refetch()
					}}>
					<RefreshCw size={16} />
					Refresh
				</button>
			</header>

			<article className="ao__panel" aria-busy={isFetching}>
				<form className="ao__search" onSubmit={handleSearch}>
					<div className="ao__input">
						<Search size={18} />

						<input
							type="search"
							aria-label="Search orders"
							placeholder="Customer name, email or order ID..."
							maxLength={254}
							value={searchInput}
							onChange={(event) => {
								setSearchInput(event.target.value)
							}}
						/>
					</div>

					<button
						type="submit"
						className="btn btn--secondary"
						disabled={isFetching}>
						Search
					</button>
				</form>

				<div
					className="ao__filters"
					role="group"
					aria-label="Order status">
					{FILTERS.map(({ value, label }) => (
						<button
							key={value}
							type="button"
							aria-pressed={status === value}
							className={`ao__filter${
								status === value ? ' ao__filter--active' : ''
							}`}
							onClick={() => {
								handleFilter(value)
							}}>
							{label}
						</button>
					))}
				</div>

				{isError ? (
					<p className="ao__error" role="alert">
						Unable to retrieve orders.
					</p>
				) : !data ? (
					<p role="status">Loading orders...</p>
				) : data.data.length === 0 ? (
					<p className="ao__muted">No orders match your filters.</p>
				) : (
					<div className="ao__table-wrap">
						<table className="ao__table">
							<thead>
								<tr>
									<th scope="col">Order</th>
									<th scope="col">Customer</th>
									<th scope="col">Date</th>
									<th scope="col">Status</th>
									<th scope="col">Payment</th>
									<th scope="col">Total</th>
									<th scope="col">Actions</th>
								</tr>
							</thead>

							<tbody>
								{data.data.map((order) => (
									<tr key={order.id}>
										<td>
											<strong>
												#
												{formatOrderReference(order.id)}
											</strong>

											<span className="ao__muted">
												{order._count.items} product
												lines
											</span>
										</td>

										<td>
											<strong>{order.user.name}</strong>

											<span className="ao__muted">
												{order.user.email}
											</span>
										</td>

										<td>
											{formatOrderDate(order.createdAt)}
										</td>

										<td>
											<OrderStatus
												status={order.status}
											/>
										</td>

										<td>
											{order.payment ? (
												<OrderStatus
													status={
														order.payment.status
													}
												/>
											) : (
												<span className="ao__muted">
													Not created
												</span>
											)}
										</td>

										<td>
											<strong>
												{formatCurrency(
													order.totalAmount,
													order.currency,
												)}
											</strong>
										</td>

										<td>
											<Link
												to={`/admin/orders/${order.id}`}
												className="btn btn--secondary">
												Details
												<DetailsIcon size={16} />
											</Link>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}

				{!isError && data && (
					<footer className="ao__footer">
						<span className="ao__muted">
							{data.meta.total} orders
						</span>

						<nav
							className="ao__pagination"
							aria-label="Orders pagination">
							<button
								type="button"
								className="btn btn--secondary"
								aria-label="Previous page"
								disabled={page <= 1 || isFetching}
								onClick={() => {
									setPage(page - 1)
								}}>
								<ChevronLeft size={18} />
							</button>

							<span>
								{page} / {Math.max(1, data.meta.totalPages)}
							</span>

							<button
								type="button"
								className="btn btn--secondary"
								aria-label="Next page"
								disabled={
									!data.meta.hasNextPage ||
									page >= MAX_PAGE ||
									isFetching
								}
								onClick={() => {
									setPage(page + 1)
								}}>
								<ChevronRight size={18} />
							</button>
						</nav>
					</footer>
				)}
			</article>
		</section>
	)
}
