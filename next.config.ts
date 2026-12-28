import type {NextConfig} from 'next';

// React development stack reconstruction needs eval; production keeps the stricter policy.
const developmentEval = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';

const config: NextConfig = {
	output: 'standalone',
	agentRules: false,
	experimental: {agentUpgrade: false},
	poweredByHeader: false,
	devIndicators: false,
	outputFileTracingExcludes: {
		'/*': [
			'./.local/**/*',
			'./.research/**/*',
			'./tests/**/*',
			'./.env*',
			'./*.log',
			'./.*-output',
			'./.audit.json',
			'./.codex/**/*',
			'./playwright-report/**/*',
			'./test-results/**/*',
		],
	},
	serverExternalPackages: ['pdfkit', 'pg'],
	headers() {
		return Promise.resolve([
			{
				source: '/:path*',
				headers: [
					{key: 'X-Content-Type-Options', value: 'nosniff'},
					{key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'},
					{key: 'X-Frame-Options', value: 'DENY'},
					{key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()'},
					{
						key: 'Content-Security-Policy',
						value: `default-src 'self'; script-src 'self' 'unsafe-inline'${developmentEval} https://smartcaptcha.cloud.yandex.ru; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://smartcaptcha.cloud.yandex.ru; font-src 'self'; connect-src 'self' https://smartcaptcha.cloud.yandex.ru; frame-src https://smartcaptcha.cloud.yandex.ru; frame-ancestors 'none'; base-uri 'self'; form-action 'self'`,
					},
				],
			},
		]);
	},
};

if (process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true' || process.env.NEXT_PUBLIC_STATIC_PREVIEW === 'true') {
	config.output = 'export';
	config.basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
	config.trailingSlash = true;
	config.images = {unoptimized: true};

	if (process.env.PAGES_WORKSPACE_ROOT) config.turbopack = {root: process.env.PAGES_WORKSPACE_ROOT};

	delete config.headers;
	delete config.serverExternalPackages;
	delete config.outputFileTracingExcludes;
}

export default config;
