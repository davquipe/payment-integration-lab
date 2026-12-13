export const MAX_PRODUCT_AMOUNT = 99999999

const PRICE_PATTERN = /^(?:0|[1-9]\d{0,5})(?:\.\d{1,2})?$/

export function priceToCents(value: string): number {
	const price = value.trim()

	if (!PRICE_PATTERN.test(price)) {
		return Number.NaN
	}

	const [integer, decimal = ''] = price.split('.')

	return Number(integer) * 100 + Number(decimal.padEnd(2, '0'))
}

export function centsToPrice(amount: number): string {
	return (amount / 100).toFixed(2)
}
