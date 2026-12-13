import { defineConfig } from 'vitest/config'

import react from '@vitejs/plugin-react'

const nodeMajorVersion = Number(process.versions.node.split('.')[0])

export default defineConfig({
	plugins: [react()],

	server: {
		host: 'localhost',
		port: 5173,
		strictPort: true,

		proxy: {
			'/api': {
				target: 'http://127.0.0.1:3000',
				changeOrigin: true,
			},
		},
	},

	test: {
		environment: 'jsdom',

		pool: 'forks',

		execArgv: nodeMajorVersion >= 25 ? ['--no-webstorage'] : [],

		environmentOptions: {
			jsdom: {
				url: 'http://localhost:5173',
			},
		},

		include: ['src/test/**/*.test.{ts,tsx}'],

		setupFiles: ['./src/test/setup.ts'],

		clearMocks: true,
		restoreMocks: true,

		coverage: {
			provider: 'v8',

			reporter: ['text', 'html', 'json-summary'],

			reportsDirectory: './coverage',

			include: [
				'src/features/**/*.{ts,tsx}',
				'src/pages/**/*.{ts,tsx}',
				'src/app/router/guards/**/*.{ts,tsx}',
				'src/shared/api/**/*.ts',
			],

			exclude: ['**/*.types.ts', '**/types/**'],
		},
	},
})
