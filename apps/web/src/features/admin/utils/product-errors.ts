export function getProductError(error: unknown): string {
	if (typeof error === 'object' && error !== null && 'status' in error) {
		switch (error.status) {
			case 400:
				return 'Invalid product information.'

			case 401:
				return 'Your session has expired.'

			case 403:
				return 'Administrator access is required.'

			case 404:
				return 'The product no longer exists.'

			case 409:
				return 'A product with this slug already exists.'

			case 'FETCH_ERROR':
			case 'TIMEOUT_ERROR':
				return 'Connection interrupted. Refresh the catalog before retrying.'

			default:
				break
		}
	}

	return 'Unable to complete the product operation.'
}
