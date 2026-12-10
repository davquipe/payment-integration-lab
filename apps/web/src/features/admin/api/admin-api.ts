import { baseApi } from '../../../shared/api/base-api'

import type { AdminDashboard } from '../types/admin.types'

export const adminApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getAdminDashboard: builder.query<AdminDashboard, void>({
			query: () => '/admin/dashboard',

			providesTags: [
				{ type: 'Order', id: 'LIST' },
				{ type: 'Product', id: 'LIST' },
			],
		}),
	}),
})

export const { useGetAdminDashboardQuery } = adminApi
