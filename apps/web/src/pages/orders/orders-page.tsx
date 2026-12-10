import { Link, useSearchParams } from 'react-router'

import { Package, ChevronRight, ChevronLeft, RefreshCw } from 'lucide-react'

import { useGetOrdersQuery } from '../../features/orders/api/orders-api'

import { OrderStatus } from '../../features/orders/components/order-status'

import {
	formatOrderDate,
	formatOrderReference,
} from '../../features/orders/utils/order.utils'

import { formatCurrency } from '../../shared/utils/currency'

import '../../features/orders/components/orders.scss'

const PAGE_SIZE = 10
const MAX_PAGE = 10000

function parsePage(value: string | null): number {
	const page = Number(value ?? 1)

	return Number.isSafeInteger(page) && page >= 1 && page <= MAX_PAGE
		? page
		: 1
}

export function OrdersPage() {
	const [params, setParams] = useSearchParams()

	const page = parsePage(params.get('page'))

	const {
		currentData: data,
		isFetching,
		isError,
		refetch,
	} = useGetOrdersQuery(
		{
			page,
			limit: PAGE_SIZE,
		},
		{
			refetchOnMountOrArgChange: true,
			refetchOnFocus: true,
			refetchOnReconnect: true,
		},
	)

	function goToPage(nextPage: number): void {
		setParams({
			page: String(nextPage),
		})
	}

	return (
		<section className="container page orders">
			<header className="orders__heading">
				<div>
					<h1 className="page__title">My orders</h1>

					<p className="page__desc">
						Track and manage your purchases.
					</p>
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

			{isError ? (
				<p role="alert">
					Unable to retrieve your orders. Please try again.
				</p>
			) : !data ? (
				<p role="status">Loading orders...</p>
			) : data.data.length === 0 ? (
				<div className="orders__empty">
					<Package size={56} strokeWidth={1} />

					<h2>
						{data.meta.total === 0
							? 'No orders yet.'
							: 'No orders on this page.'}
					</h2>

					{data.meta.total === 0 ? (
						<Link to="/products" className="btn btn--primary">
							Explore products
						</Link>
					) : (
						<button
							type="button"
							className="btn btn--secondary"
							onClick={() => goToPage(1)}>
							Back to first page
						</button>
					)}
				</div>
			) : (
				<>
					<p className="orders__muted">{data.meta.total} orders</p>

					<div className="orders__list" aria-busy={isFetching}>
						{data.data.map((order) => {
							const quantity = order.items.reduce(
								(total, item) => total + item.quantity,
								0,
							)

							return (
								<article
									key={order.id}
									className="orders__card">
									<header className="orders__head">
										<div>
											<h2>
												Order #
												{formatOrderReference(order.id)}
											</h2>

											<p className="orders__muted">
												{formatOrderDate(
													order.createdAt,
												)}
												{' · '}
												{quantity} items
											</p>
										</div>

										<OrderStatus status={order.status} />
									</header>

									<div className="orders__preview">
										{order.items.map((item) => (
											<span key={item.id}>
												{item.productName}
												{' × '}
												{item.quantity}
											</span>
										))}
									</div>

									<footer className="orders__foot">
										<strong className="orders__amount">
											{formatCurrency(
												order.totalAmount,
												order.currency,
											)}
										</strong>

										<Link
											to={`/orders/${order.id}`}
											className="btn btn--secondary">
											View details
											<ChevronRight size={16} />
										</Link>
									</footer>
								</article>
							)
						})}
					</div>

					<nav
						className="orders__pagination"
						aria-label="Orders pagination">
						<button
							type="button"
							className="btn btn--secondary"
							disabled={page <= 1 || isFetching}
							onClick={() => goToPage(page - 1)}>
							<ChevronLeft size={16} />
							Previous
						</button>

						<span className="orders__muted">
							{page} / {data.meta.totalPages}
						</span>

						<button
							type="button"
							className="btn btn--secondary"
							disabled={
								!data.meta.hasNextPage ||
								page >= MAX_PAGE ||
								isFetching
							}
							onClick={() => goToPage(page + 1)}>
							Next
							<ChevronRight size={16} />
						</button>
					</nav>
				</>
			)}
		</section>
	)
}
