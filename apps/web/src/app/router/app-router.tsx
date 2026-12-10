import { Route, Routes } from 'react-router'

import { StorefrontLayout } from '../../layouts/storefront/storefront-layout'

import { HomePage } from '../../pages/home/home-page'

import { StatusPage } from '../../pages/status/status-page'

import { NotFoundPage } from '../../pages/not-found/not-found-page'

export function AppRouter() {
	return (
		<Routes>
			<Route element={<StorefrontLayout />}>
				<Route index element={<HomePage />} />

				<Route path="status" element={<StatusPage />} />

				<Route path="*" element={<NotFoundPage />} />
			</Route>
		</Routes>
	)
}
