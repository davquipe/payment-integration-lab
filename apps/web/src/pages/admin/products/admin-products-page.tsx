import { useRef, useState } from 'react'

import type { FormEvent } from 'react'

import {
	Plus,
	Search,
	Pencil,
	Package,
	RefreshCw,
	ChevronLeft,
	ChevronRight,
} from 'lucide-react'

import {
	useGetAdminProductsQuery,
	useCreateProductMutation,
	useUpdateProductMutation,
	useUpdateProductAvailabilityMutation,
} from '../../../features/admin/api/admin-products-api'

import { ProductForm } from '../../../features/admin/components/product-form'

import { getProductError } from '../../../features/admin/utils/product-errors'

import { formatCurrency } from '../../../shared/utils/currency'

import type { Product } from '../../../features/products/types/product.types'

import type {
	ProductAvailability,
	ProductPayload,
} from '../../../features/admin/types/admin-products.types'

import './admin-products-page.scss'

const PAGE_SIZE = 10
const MAX_PAGE = 10000

const FILTERS: readonly {
	value: ProductAvailability
	label: string
}[] = [
	{
		value: 'all',
		label: 'All products',
	},
	{
		value: 'active',
		label: 'Active',
	},
	{
		value: 'inactive',
		label: 'Inactive',
	},
]

type ProductEditor = 'create' | Product | null

export function AdminProductsPage() {
	const [page, setPage] = useState(1)

	const [searchInput, setSearchInput] = useState('')

	const [search, setSearch] = useState('')

	const [availability, setAvailability] = useState<ProductAvailability>('all')

	const [editor, setEditor] = useState<ProductEditor>(null)

	const [error, setError] = useState<string | null>(null)

	const availabilityLock = useRef(false)

	const {
		currentData: data,
		isFetching,
		isError,
		refetch,
	} = useGetAdminProductsQuery(
		{
			page,
			limit: PAGE_SIZE,
			search: search || undefined,
			availability,
		},
		{
			refetchOnMountOrArgChange: true,
			refetchOnFocus: true,
			refetchOnReconnect: true,
		},
	)

	const [createProduct] = useCreateProductMutation()

	const [updateProduct] = useUpdateProductMutation()

	const [updateAvailability, { isLoading: isUpdatingAvailability }] =
		useUpdateProductAvailabilityMutation()

	const busy = isFetching || isUpdatingAvailability

	const editorOpen = editor !== null

	function handleSearch(event: FormEvent<HTMLFormElement>): void {
		event.preventDefault()

		setSearch(searchInput.trim())
		setPage(1)
		setError(null)
	}

	function handleFilter(value: ProductAvailability): void {
		setAvailability(value)
		setPage(1)
		setError(null)
	}

	async function handleSave(payload: ProductPayload): Promise<void> {
		if (editor === null) {
			return
		}

		if (editor === 'create') {
			await createProduct(payload).unwrap()

			setPage(1)
			setSearch('')
			setSearchInput('')
			setAvailability('all')
		} else {
			await updateProduct({
				id: editor.id,
				body: payload,
			}).unwrap()
		}

		setEditor(null)
	}

	async function handleAvailability(product: Product): Promise<void> {
		if (availabilityLock.current || editorOpen || busy || isError) {
			return
		}

		const nextStatus = !product.isActive

		const action = nextStatus ? 'Activate' : 'Deactivate'

		if (!window.confirm(`${action} "${product.name}"?`)) {
			return
		}

		availabilityLock.current = true
		setError(null)

		try {
			await updateAvailability({
				id: product.id,
				isActive: nextStatus,
			}).unwrap()
		} catch (error: unknown) {
			setError(getProductError(error))
		} finally {
			availabilityLock.current = false
		}
	}

	return (
		<section className="admin-products">
			<header className="admin-products__heading">
				<div>
					<h1>Products</h1>

					<p>Manage your store catalog.</p>
				</div>

				<button
					type="button"
					className="btn btn--primary"
					disabled={editorOpen || busy}
					onClick={() => {
						setError(null)
						setEditor('create')
					}}>
					<Plus size={18} />
					New product
				</button>
			</header>

			{editor !== null && (
				<ProductForm
					key={editor === 'create' ? 'create' : editor.id}
					product={editor === 'create' ? undefined : editor}
					onSave={handleSave}
					onCancel={() => setEditor(null)}
				/>
			)}

			{error && (
				<p className="admin-products__error" role="alert">
					{error}
				</p>
			)}

			<div className="admin-products__panel" aria-busy={busy}>
				<header className="admin-products__toolbar">
					<form
						className="admin-products__search"
						onSubmit={handleSearch}>
						<div className="admin-products__input">
							<Search size={18} />

							<input
								type="search"
								aria-label="Search products"
								placeholder="Search products..."
								maxLength={150}
								value={searchInput}
								onChange={(event) => {
									setSearchInput(event.target.value)
								}}
							/>
						</div>

						<button
							type="submit"
							className="btn btn--secondary"
							disabled={busy}>
							Search
						</button>
					</form>

					<button
						type="button"
						className="btn btn--secondary"
						disabled={busy}
						onClick={() => {
							setError(null)
							void refetch()
						}}>
						<RefreshCw size={16} />
						Refresh
					</button>
				</header>

				<div
					className="admin-products__filters"
					role="group"
					aria-label="Product availability">
					{FILTERS.map(({ value, label }) => (
						<button
							key={value}
							type="button"
							aria-pressed={availability === value}
							className={`admin-products__filter${
								availability === value
									? ' admin-products__filter--active'
									: ''
							}`}
							onClick={() => {
								handleFilter(value)
							}}>
							{label}
						</button>
					))}
				</div>

				{isError ? (
					<p className="admin-products__error" role="alert">
						Unable to retrieve products. Please refresh the catalog.
					</p>
				) : !data ? (
					<p role="status">Loading products...</p>
				) : data.data.length === 0 ? (
					<div className="admin-products__empty">
						<Package size={48} strokeWidth={1} />

						<h2>No products found</h2>

						<p>Try another search or availability filter.</p>
					</div>
				) : (
					<div className="admin-products__table-wrap">
						<table className="admin-products__table">
							<thead>
								<tr>
									<th scope="col">Product</th>
									<th scope="col">Price</th>
									<th scope="col">Status</th>
									<th scope="col">Actions</th>
								</tr>
							</thead>

							<tbody>
								{data.data.map((product) => (
									<tr key={product.id}>
										<td>
											<div className="admin-products__product">
												<div className="admin-products__visual">
													<Package
														size={24}
														strokeWidth={1.25}
													/>
												</div>

												<div>
													<strong>
														{product.name}
													</strong>

													<span>{product.slug}</span>
												</div>
											</div>
										</td>

										<td>
											<strong>
												{formatCurrency(
													product.unitAmount,
													product.currency,
												)}
											</strong>
										</td>

										<td>
											<span
												className={`admin-products__status${
													product.isActive
														? ' admin-products__status--active'
														: ''
												}`}>
												{product.isActive
													? 'Active'
													: 'Inactive'}
											</span>
										</td>

										<td>
											<div className="admin-products__actions">
												<button
													type="button"
													className="btn btn--secondary"
													aria-label={`Edit ${product.name}`}
													disabled={
														busy || editorOpen
													}
													onClick={() => {
														setError(null)
														setEditor(product)
													}}>
													<Pencil size={15} />
													Edit
												</button>

												<button
													type="button"
													className="btn btn--secondary"
													aria-label={`${
														product.isActive
															? 'Deactivate'
															: 'Activate'
													} ${product.name}`}
													disabled={
														busy || editorOpen
													}
													onClick={() => {
														void handleAvailability(
															product,
														)
													}}>
													{product.isActive
														? 'Deactivate'
														: 'Activate'}
												</button>
											</div>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}

				{!isError && data && (
					<footer className="admin-products__footer">
						<span>{data.meta.total} products</span>

						<nav
							className="admin-products__pagination"
							aria-label="Products pagination">
							<button
								type="button"
								className="btn btn--secondary"
								aria-label="Previous page"
								disabled={page <= 1 || busy}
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
									busy
								}
								onClick={() => {
									setPage(page + 1)
								}}>
								<ChevronRight size={18} />
							</button>
						</nav>
					</footer>
				)}
			</div>
		</section>
	)
}
