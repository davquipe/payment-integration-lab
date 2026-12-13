import { describe, expect, it } from 'vitest'

import {
	centsToPrice,
	priceToCents,
	MAX_PRODUCT_AMOUNT,
} from '../../features/admin/utils/product-price'

import { productSchema } from '../../features/admin/schemas/product.schema'

describe('Financial amount conversion', () => {
	it.each([
		['0.01', 1],
		['0.29', 29],
		['1.10', 110],
		['19.99', 1999],
		['129.00', 12900],
		['129', 12900],
		['129.9', 12990],
		['999999.99', 99999999],
	])('converts %s USD to %i cents', (price, expected) => {
		expect(priceToCents(price)).toBe(expected)
	})

	it.each([
		'',
		'-10',
		'1.999',
		'1e3',
		'Infinity',
		'NaN',
		'1,99',
		'1000000',
		'12abc',
	])('rejects malformed amount %s', (price) => {
		expect(priceToCents(price)).toBeNaN()
	})

	it('formats integer amounts correctly', () => {
		expect(centsToPrice(1)).toBe('0.01')
		expect(centsToPrice(29)).toBe('0.29')
		expect(centsToPrice(12900)).toBe('129.00')
	})

	it('preserves the maximum amount during conversion', () => {
		expect(priceToCents(centsToPrice(MAX_PRODUCT_AMOUNT))).toBe(
			MAX_PRODUCT_AMOUNT,
		)
	})
})

describe('Product form validation', () => {
	const validProduct = {
		name: 'Test Product',
		slug: 'test-product',
		description: 'Product for automated testing.',
		price: '19.99',
	}

	it('accepts a valid product', async () => {
		await expect(productSchema.validate(validProduct)).resolves.toEqual(
			validProduct,
		)
	})

	it.each([
		{ name: 'A' },
		{ slug: 'Invalid Slug' },
		{ description: 'Short' },
		{ price: '0.00' },
		{ price: '-10' },
		{ price: '19.999' },
	])('rejects invalid product fields: %j', async (changes) => {
		await expect(
			productSchema.validate({
				...validProduct,
				...changes,
			}),
		).rejects.toThrow()
	})
})
