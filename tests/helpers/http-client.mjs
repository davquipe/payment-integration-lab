import assert from 'node:assert/strict'

import { BASE_URL, ORIGIN } from './test-environment.mjs'

export async function request(
	path,
	{
		method = 'GET',
		token,
		cookie,
		body,
		rawBody,
		origin = ORIGIN,
		headers = {},
	} = {},
) {
	assert.ok(
		path.startsWith('/') && !path.startsWith('//'),
		'Invalid API path',
	)

	const requestHeaders = {
		Accept: 'application/json',
		Origin: origin,
		...headers,
	}

	if (token) {
		requestHeaders.Authorization = `Bearer ${token}`
	}

	if (cookie) {
		requestHeaders.Cookie = cookie
	}

	if (body !== undefined || rawBody !== undefined) {
		requestHeaders['Content-Type'] = 'application/json'
	}

	const response = await fetch(`${BASE_URL}${path}`, {
		method,
		headers: requestHeaders,

		body:
			rawBody ?? (body === undefined ? undefined : JSON.stringify(body)),

		redirect: 'error',
		signal: AbortSignal.timeout(15000),
	})

	const text = await response.text()

	return {
		status: response.status,

		body: text ? JSON.parse(text) : null,

		cookies: response.headers.getSetCookie(),
	}
}

export function expectStatus(response, expected, operation = 'HTTP request') {
	const allowed = Array.isArray(expected) ? expected : [expected]

	assert.ok(
		allowed.includes(response.status),
		`${operation}: expected ${allowed.join(
			' or ',
		)}, received ${response.status}`,
	)
}

export function getRefreshCookie(response) {
	const cookie = response.cookies.find((value) =>
		value.startsWith('refresh_token='),
	)

	assert.ok(typeof cookie === 'string', 'Refresh token cookie is missing')

	return {
		value: cookie.split(';', 1)[0],
		httpOnly: /;\s*HttpOnly(?:;|$)/i.test(cookie),
		sameSite: /;\s*SameSite=Strict(?:;|$)/i.test(cookie),
		path: /;\s*Path=\/api\/auth(?:;|$)/i.test(cookie),
	}
}
