import { Route, Routes } from 'react-router'

import { StorefrontLayout } from '../../layouts/storefront/storefront-layout'

import { HomePage } from '../../pages/home/home-page'
import { StatusPage } from '../../pages/status/status-page'
import { NotFoundPage } from '../../pages/not-found/not-found-page'
import { LoginPage } from '../../pages/login/login-page'
import { RegisterPage } from '../../pages/register/register-page'
import { AccountPage } from '../../pages/account/account-page'
import { AdminPage } from '../../pages/admin/admin-page'

import { ProductsPage } from '../../pages/products/products-page'

import { ProductDetailPage } from '../../pages/product-detail/product-detail-page'

import { CartPage } from '../../pages/cart/cart-page'

import { GuestRoute } from './guards/guest-route'

import { ProtectedRoute } from './guards/protected-route'

export function AppRouter() {
	return (
		<Routes>
			<Route element={<StorefrontLayout />}>
				<Route index element={<HomePage />} />

				<Route path="products" element={<ProductsPage />} />

				<Route path="products/:id" element={<ProductDetailPage />} />

				<Route path="cart" element={<CartPage />} />

				<Route path="status" element={<StatusPage />} />

				<Route element={<GuestRoute />}>
					<Route path="login" element={<LoginPage />} />

					<Route path="register" element={<RegisterPage />} />
				</Route>

				<Route element={<ProtectedRoute />}>
					<Route path="account" element={<AccountPage />} />
				</Route>

				<Route element={<ProtectedRoute roles={['ADMIN']} />}>
					<Route path="admin" element={<AdminPage />} />
				</Route>

				<Route path="*" element={<NotFoundPage />} />
			</Route>
		</Routes>
	)
}
