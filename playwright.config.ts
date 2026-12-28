import {defineConfig} from '@playwright/test';

export default defineConfig({
	testDir: './tests/e2e',
	workers: 1,
	use: {
		baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:3000',
		launchOptions: {
			executablePath: process.env.CI ? undefined : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
		},
		trace: 'retain-on-failure',
	},
	reporter: [['list'], ['html', {open: 'never'}]],
});
