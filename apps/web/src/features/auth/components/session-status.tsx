import { useAppSelector } from '../../../app/store/hooks'

import { useRestoreSessionMutation } from '../api/auth-api'

export function SessionStatus() {
	const status = useAppSelector((state) => state.auth.status)

	const [restoreSession, { isLoading }] = useRestoreSessionMutation()

	if (status === 'checking' || isLoading) {
		return (
			<section className="container page">
				<p role="status">Checking your session...</p>
			</section>
		)
	}

	return (
		<section className="container page">
			<h1 className="page__title">Unable to verify your session</h1>

			<p className="page__desc">
				The server may be temporarily unavailable.
			</p>

			<div>
				<button
					type="button"
					className="btn btn--secondary"
					disabled={isLoading}
					onClick={() => {
						void restoreSession()
					}}>
					Try again
				</button>
			</div>
		</section>
	)
}
