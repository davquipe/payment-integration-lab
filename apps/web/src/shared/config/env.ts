const apiBaseUrl: unknown = import.meta.env.VITE_API_BASE_URL

if (
	typeof apiBaseUrl !== 'string' ||
	!apiBaseUrl.startsWith('/') ||
	apiBaseUrl.startsWith('//')
) {
	throw new Error('Invalid VITE_API_BASE_URL')
}

export const env = {
	apiBaseUrl: apiBaseUrl.replace(/\/+$/, ''),
} as const
