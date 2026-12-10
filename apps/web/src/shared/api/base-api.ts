import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

import { env } from '../config/env'

export const baseApi = createApi({
	reducerPath: 'api',

	baseQuery: fetchBaseQuery({
		baseUrl: env.apiBaseUrl,
		credentials: 'same-origin',
		timeout: 15000,
	}),

	tagTypes: ['Health', 'Auth', 'Product', 'Order', 'Payment', 'Refund'],

	endpoints: () => ({}),

	refetchOnReconnect: true,
})
