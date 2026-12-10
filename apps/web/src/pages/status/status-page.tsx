import { Activity, Database, RefreshCw } from 'lucide-react'

import {
	useGetHealthQuery,
	useGetReadinessQuery,
} from '../../features/health/api/health-api'

import './status-page.scss'

export function StatusPage() {
	const health = useGetHealthQuery()

	const readiness = useGetReadinessQuery()

	const isFetching = health.isFetching || readiness.isFetching

	const checks = [
		{
			id: 'api',
			name: 'NestJS API',
			description: 'REST API availability',
			Icon: Activity,
			online: health.isSuccess && health.data?.status === 'ok',
			loading: health.isLoading,
			error: health.isError,
		},
		{
			id: 'database',
			name: 'PostgreSQL',
			description: 'Database connectivity',
			Icon: Database,
			online:
				readiness.isSuccess && readiness.data?.database === 'connected',
			loading: readiness.isLoading,
			error: readiness.isError,
		},
	]

	function handleRefresh(): void {
		void health.refetch()
		void readiness.refetch()
	}

	return (
		<section className="container page status">
			<div className="status__heading">
				<div>
					<h1 className="page__title">System status</h1>

					<p className="page__desc">
						Payment Integration Lab infrastructure.
					</p>
				</div>

				<button
					type="button"
					className="btn btn--secondary"
					onClick={handleRefresh}
					disabled={isFetching}>
					<RefreshCw size={16} />

					{isFetching ? 'Checking...' : 'Refresh'}
				</button>
			</div>

			<div
				className="status__grid"
				aria-live="polite"
				aria-busy={isFetching}>
				{checks.map(
					({
						id,
						name,
						description,
						Icon,
						online,
						loading,
						error,
					}) => (
						<article key={id} className="status__card">
							<div className="status__icon">
								<Icon size={24} />
							</div>

							<div className="status__info">
								<h2>{name}</h2>

								<p>{description}</p>
							</div>

							<span
								className={`status__badge ${
									loading
										? ''
										: error || !online
											? 'status__badge--offline'
											: 'status__badge--online'
								}`}>
								{loading
									? 'Checking'
									: error || !online
										? 'Unavailable'
										: 'Operational'}
							</span>
						</article>
					),
				)}
			</div>

			{health.data && !health.isError && (
				<div className="status__details">
					<p>Service: {health.data.service}</p>

					<p>Uptime: {Math.floor(health.data.uptime)} s</p>

					<p>
						Last check:{' '}
						{new Date(health.data.timestamp).toLocaleString()}
					</p>
				</div>
			)}
		</section>
	)
}
