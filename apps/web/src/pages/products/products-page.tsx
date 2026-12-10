import { Link, useSearchParams } from 'react-router'

import type { FormEvent } from 'react'

import { Search, ChevronLeft, ChevronRight } from 'lucide-react'

import { useGetProductsQuery } from '../../features/products/api/products-api'

import { ProductCard } from '../../features/products/components/product-card'

import './products-page.scss'

const PAGE_SIZE = 12
const MAX_PAGE = 10000

function parsePage(value: string | null): number {
	if (!value || !/^\d+$/.test(value)) {
		return 1
	}

	const page = Number(value)

	return Number.isSafeInteger(page) && page >= 1 && page <= MAX_PAGE
		? page
		: 1
}

export function ProductsPage() {
	const [params, setParams] = useSearchParams()

	const page = parsePage(params.get('page'))

	const search = (params.get('search') ?? '').trim().slice(0, 150)

	const {
		currentData: data,
		isFetching,
		isError,
		refetch,
	} = useGetProductsQuery({
		page,
		limit: PAGE_SIZE,
		...(search ? { search } : {}),
	})

	function navigateTo(nextPage: number, nextSearch: string): void {
		const next = new URLSearchParams()

		next.set('page', String(nextPage))

		if (nextSearch) {
			next.set('search', nextSearch)
		}

		setParams(next)
	}

	function handleSearch(event: FormEvent<HTMLFormElement>): void {
		event.preventDefault()

		const formData = new FormData(event.currentTarget)

		const value = formData.get('search')

		navigateTo(
			1,
			typeof value === 'string' ? value.trim().slice(0, 150) : '',
		)
	}

	return (
		<section className="container page catalog">
			<div className="catalog__heading">
				<h1 className="page__title">Explore our essentials.</h1>

				<p className="page__desc">
					Technology designed for your everyday life.
				</p>
			</div>

			<form
				key={search}
				className="catalog__search"
				role="search"
				onSubmit={handleSearch}>
				<div className="catalog__field">
					<Search size={18} aria-hidden="true" />

					<input
						name="search"
						type="search"
						aria-label="Search products"
						placeholder="Search products..."
						defaultValue={search}
						maxLength={150}
					/>
				</div>

				<button type="submit" className="btn btn--primary">
					Search
				</button>

				{search && (
					<Link to="/products" className="btn btn--secondary">
						Clear
					</Link>
				)}
			</form>

			<div className="catalog__results" aria-live="polite">
				{data && (
					<>
						<span>{data.meta.total} products</span>

						<span>
							Page {page} of {Math.max(data.meta.totalPages, 1)}
						</span>
					</>
				)}
			</div>

			{isError ? (
				<div className="catalog__message" role="alert">
					<p>Unable to load products.</p>

					<button
						type="button"
						className="btn btn--secondary"
						onClick={() => {
							void refetch()
						}}
						disabled={isFetching}>
						Try again
					</button>
				</div>
			) : !data ? (
				<div
					className="catalog__grid"
					role="status"
					aria-label="Loading products">
					{Array.from({ length: 6 }, (_, position) => (
						<div
							key={`placeholder-${position}`}
							className="catalog__skeleton"
							aria-hidden="true"
						/>
					))}
				</div>
			) : (
				<>
					<div className="catalog__grid" aria-busy={isFetching}>
						{data.data.map((product) => (
							<ProductCard key={product.id} product={product} />
						))}
					</div>

					{data.data.length === 0 && (
						<div className="catalog__message">
							<h2>No products found.</h2>

							<button
								type="button"
								className="btn btn--secondary"
								onClick={() => navigateTo(1, '')}>
								View all products
							</button>
						</div>
					)}

					<nav
						className="catalog__pagination"
						aria-label="Catalog pagination">
						<button
							type="button"
							className="btn btn--secondary"
							disabled={page <= 1 || isFetching}
							onClick={() => {
								navigateTo(page - 1, search)
							}}>
							<ChevronLeft size={16} />
							Previous
						</button>

						<span>{page}</span>

						<button
							type="button"
							className="btn btn--secondary"
							disabled={
								!data.meta.hasNextPage ||
								page >= MAX_PAGE ||
								isFetching
							}
							onClick={() => {
								navigateTo(page + 1, search)
							}}>
							Next
							<ChevronRight size={16} />
						</button>
					</nav>
				</>
			)}
		</section>
	)
}
