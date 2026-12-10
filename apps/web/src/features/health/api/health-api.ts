import { baseApi } from '../../../shared/api/base-api'

import type { HealthResponse, ReadinessResponse } from '../types/health.types'

export const healthApi = baseApi.injectEndpoints({
	endpoints: (builder) => ({
		getHealth: builder.query<HealthResponse, void>({
			query: () => '/health',
			providesTags: ['Health'],
		}),

		getReadiness: builder.query<ReadinessResponse, void>({
			query: () => '/health/ready',
			providesTags: ['Health'],
		}),
	}),
})

export const { useGetHealthQuery, useGetReadinessQuery } = healthApi
