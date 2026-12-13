import { setupServer } from 'msw/node'

export const API_URL = 'http://localhost:5173/api'

export const server = setupServer()
