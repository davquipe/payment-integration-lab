import { Route, Routes } from 'react-router'

import { StorefrontLayout } from '../../layouts/storefront/storefront-layout'
import { AdminLayout } from '../../layouts/admin/admin-layout'

import { HomePage } from '../../pages/home/home-page'
import { StatusPage } from '../../pages/status/status-page'
import { NotFoundPage } from '../../pages/not-found/not-found-page'
import { LoginPage } from '../../pages/login/login-page'
import { RegisterPage } from '../../pages/register/register-page'
import { AccountPage } from '../../pages/account/account-page'

import { AdminPage } from '../../pages/admin/admin-page'
import { AdminProductsPage } from '../../pages/admin/products/admin-products-page'
import { AdminOrdersPage } from '../../pages/admin/orders/admin-orders-page'
import { AdminOrderDetailPage } from '../../pages/admin/orders/admin-order-detail-page'

import { ProductsPage } from '../../pages/products/products-page'
import { ProductDetailPage } from '../../pages/product-detail/product-detail-page'
import { CartPage } from '../../pages/cart/cart-page'
import { CheckoutPage } from '../../pages/checkout/checkout-page'
import { CheckoutResultPage } from '../../pages/checkout-result/checkout-result-page'
import { OrdersPage } from '../../pages/orders/orders-page'
import { OrderDetailPage } from '../../pages/order-detail/order-detail-page'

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

					<Route path="orders" element={<OrdersPage />} />

					<Route path="orders/:id" element={<OrderDetailPage />} />

					<Route path="checkout" element={<CheckoutPage />} />

					<Route
						path="checkout/success"
						element={<CheckoutResultPage mode="success" />}
					/>

					<Route
						path="checkout/cancel"
						element={<CheckoutResultPage mode="cancel" />}
					/>
				</Route>

				<Route path="*" element={<NotFoundPage />} />
			</Route>

			<Route element={<ProtectedRoute roles={['ADMIN']} />}>
				<Route path="admin" element={<AdminLayout />}>
					<Route index element={<AdminPage />} />

					<Route path="products" element={<AdminProductsPage />} />

					<Route path="orders" element={<AdminOrdersPage />} />

					<Route
						path="orders/:id"
						element={<AdminOrderDetailPage />}
					/>

					<Route path="*" element={<NotFoundPage />} />
				</Route>
			</Route>
		</Routes>
	)
}
