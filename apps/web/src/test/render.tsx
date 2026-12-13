import { render } from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import { Provider } from 'react-redux'

import { MemoryRouter } from 'react-router'

import type { ReactElement } from 'react'

import { store } from '../app/store/store'

export function renderApp(element: ReactElement, initialPath = '/') {
	const user = userEvent.setup()

	const result = render(
		<Provider store={store}>
			<MemoryRouter initialEntries={[initialPath]}>
				{element}
			</MemoryRouter>
		</Provider>,
	)

	return {
		...result,
		user,
		store,
	}
}
