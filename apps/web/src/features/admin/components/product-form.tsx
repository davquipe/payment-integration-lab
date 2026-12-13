import { useForm } from 'react-hook-form'

import { yupResolver } from '@hookform/resolvers/yup'

import { Save, X } from 'lucide-react'

import type { Product } from '../../products/types/product.types'

import type { ProductPayload } from '../types/admin-products.types'

import { productSchema } from '../schemas/product.schema'

import type { ProductFormValues } from '../schemas/product.schema'

import { centsToPrice, priceToCents } from '../utils/product-price'

import { getProductError } from '../utils/product-errors'

interface ProductFormProps {
	product?: Product
	onSave: (payload: ProductPayload) => Promise<void>
	onCancel: () => void
}

function getDefaultValues(product?: Product): ProductFormValues {
	return {
		name: product?.name ?? '',
		slug: product?.slug ?? '',
		description: product?.description ?? '',
		price: product ? centsToPrice(product.unitAmount) : '',
	}
}

export function ProductForm({ product, onSave, onCancel }: ProductFormProps) {
	const {
		register,
		handleSubmit,
		setError,
		clearErrors,
		formState: { errors, isSubmitting, isDirty },
	} = useForm<ProductFormValues>({
		resolver: yupResolver(productSchema),
		defaultValues: getDefaultValues(product),
		mode: 'onBlur',
	})

	const submit = handleSubmit(async (values) => {
		clearErrors('root.server')

		try {
			await onSave({
				name: values.name,
				slug: values.slug,
				description: values.description,
				unitAmount: priceToCents(values.price),
			})
		} catch (error: unknown) {
			setError('root.server', {
				message: getProductError(error),
			})
		}
	})

	function handleCancel(): void {
		if (isSubmitting) {
			return
		}

		if (isDirty && !window.confirm('Discard unsaved changes?')) {
			return
		}

		onCancel()
	}

	return (
		<form
			className="product-form"
			noValidate
			onSubmit={(event) => {
				void submit(event)
			}}>
			<header className="product-form__header">
				<div>
					<h2>{product ? 'Edit product' : 'New product'}</h2>

					<p>Configure your product information.</p>
				</div>

				<button
					type="button"
					className="product-form__close"
					aria-label="Close product form"
					disabled={isSubmitting}
					onClick={handleCancel}>
					<X size={20} />
				</button>
			</header>

			<fieldset className="product-form__fields" disabled={isSubmitting}>
				<div className="product-form__field">
					<label htmlFor="product-name">Product name</label>

					<input
						id="product-name"
						type="text"
						placeholder="Wireless Headphones"
						maxLength={150}
						aria-invalid={Boolean(errors.name)}
						{...register('name')}
					/>

					{errors.name && (
						<span role="alert">{errors.name.message}</span>
					)}
				</div>

				<div className="product-form__field">
					<label htmlFor="product-slug">Slug</label>

					<input
						id="product-slug"
						type="text"
						placeholder="wireless-headphones"
						maxLength={150}
						autoComplete="off"
						aria-invalid={Boolean(errors.slug)}
						{...register('slug')}
					/>

					{errors.slug && (
						<span role="alert">{errors.slug.message}</span>
					)}
				</div>

				<div className="product-form__field">
					<label htmlFor="product-price">Price (USD)</label>

					<div className="product-form__price">
						<span>$</span>

						<input
							id="product-price"
							type="text"
							inputMode="decimal"
							placeholder="0.00"
							maxLength={9}
							aria-invalid={Boolean(errors.price)}
							{...register('price')}
						/>

						<span>USD</span>
					</div>

					{errors.price && (
						<span role="alert">{errors.price.message}</span>
					)}
				</div>

				<div className="product-form__field">
					<label htmlFor="product-description">Description</label>

					<textarea
						id="product-description"
						rows={5}
						maxLength={2000}
						placeholder="Describe your product..."
						aria-invalid={Boolean(errors.description)}
						{...register('description')}
					/>

					{errors.description && (
						<span role="alert">{errors.description.message}</span>
					)}
				</div>
			</fieldset>

			{errors.root?.server?.message && (
				<p className="product-form__error" role="alert">
					{errors.root.server.message}
				</p>
			)}

			<footer className="product-form__actions">
				<button
					type="button"
					className="btn btn--secondary"
					disabled={isSubmitting}
					onClick={handleCancel}>
					Cancel
				</button>

				<button
					type="submit"
					className="btn btn--primary"
					disabled={isSubmitting || (Boolean(product) && !isDirty)}>
					<Save size={16} />

					{isSubmitting
						? 'Saving...'
						: product
							? 'Save changes'
							: 'Create product'}
				</button>
			</footer>
		</form>
	)
}
