export interface HealthResponse {
	status: 'ok'
	service: string
	timestamp: string
	uptime: number
}

export interface ReadinessResponse {
	status: 'ok'
	database: 'connected'
	timestamp: string
}
