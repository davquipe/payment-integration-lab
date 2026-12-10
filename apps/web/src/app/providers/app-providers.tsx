import type { PropsWithChildren } from 'react'

import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router'

import { store } from '../store/store'

export function AppProviders({ children }: PropsWithChildren) {
	return (
		<Provider store={store}>
			<BrowserRouter>{children}</BrowserRouter>
		</Provider>
	)
}
