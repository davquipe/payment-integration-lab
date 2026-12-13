import { object, string } from 'yup'

import type { InferType } from 'yup'

import { MAX_PRODUCT_AMOUNT, priceToCents } from '../utils/product-price'

export const productSchema = object({
	name: string()
		.trim()
		.required('Product name is required')
		.min(3, 'Enter at least 3 characters')
		.max(150, 'Enter up to 150 characters'),

	slug: string()
		.trim()
		.required('Slug is required')
		.min(3, 'Enter at least 3 characters')
		.max(150, 'Enter up to 150 characters')
		.matches(
			/^[a-z0-9]+(?:-[a-z0-9]+)*$/,
			'Use lowercase letters, numbers and hyphens',
		),

	description: string()
		.trim()
		.required('Description is required')
		.min(10, 'Enter at least 10 characters')
		.max(2000, 'Enter up to 2000 characters'),

	price: string()
		.trim()
		.required('Price is required')
		.test(
			'valid-price',
			'Enter a valid price between $0.01 and $999,999.99',
			(value: string | undefined): boolean => {
				const amount: number = priceToCents(value ?? '')

				return (
					Number.isSafeInteger(amount) &&
					amount >= 1 &&
					amount <= MAX_PRODUCT_AMOUNT
				)
			},
		),
}).required()

export type ProductFormValues = InferType<typeof productSchema>
