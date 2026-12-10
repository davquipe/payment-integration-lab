import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@fontsource-variable/manrope'

import { AppProviders } from './app/providers/app-providers'

import { AppRouter } from './app/router/app-router'

import { store } from './app/store/store'

import { authApi } from './features/auth/api/auth-api'

import './shared/styles/main.scss'

const root = document.getElementById('root')

if (!root) {
	throw new Error('Root element not found')
}

void store.dispatch(
	authApi.endpoints.restoreSession.initiate(undefined, {
		track: false,
	}),
)

createRoot(root).render(
	<StrictMode>
		<AppProviders>
			<AppRouter />
		</AppProviders>
	</StrictMode>,
)
