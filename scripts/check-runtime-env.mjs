const required = ['PUBLIC_URL', 'DATABASE_URL', 'SUBMISSIONS_API_URL', 'CONSENT_VERSION', 'REPORT_EMAIL_API_TOKEN'];
const errors = required.filter((key) => !process.env[key]?.trim()).map((key) => `${key} is required`);

if (process.env.CAPTCHA_ENABLED === 'true') {
	for (const key of ['NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY', 'YANDEX_CAPTCHA_SERVER_KEY'])
		if (!process.env[key]?.trim()) errors.push(`${key} is required when CAPTCHA_ENABLED=true`);
}

for (const key of ['PUBLIC_URL', 'SUBMISSIONS_API_URL']) {
	if (!process.env[key]) continue;
	try {
		const url = new URL(process.env[key]);

		if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
			errors.push(`${key} must be an HTTPS URL without credentials, query or fragment`);
	} catch {
		errors.push(`${key} must be a valid HTTPS URL`);
	}
}

if (process.env.DATABASE_URL) {
	try {
		if (!['postgres:', 'postgresql:'].includes(new URL(process.env.DATABASE_URL).protocol))
			errors.push('DATABASE_URL must use PostgreSQL');
	} catch {
		errors.push('DATABASE_URL must be a valid PostgreSQL URL');
	}
}

if (process.env.DELIVERY_MODE !== 'live') errors.push('DELIVERY_MODE must be live for a packaged environment');

if (process.env.ALLOW_LOCAL_STORAGE !== 'false') errors.push('ALLOW_LOCAL_STORAGE must be false');

if (process.env.SUBMISSIONS_REPORT_EMAIL_ONLY !== 'true')
	errors.push('SUBMISSIONS_REPORT_EMAIL_ONLY must be true after deploying the compatible backend');

if (process.env.REPORT_EMAIL_API_TOKEN && !/^[!-~]{32,}$/.test(process.env.REPORT_EMAIL_API_TOKEN.trim()))
	errors.push('REPORT_EMAIL_API_TOKEN must contain at least 32 printable ASCII characters without spaces');

if (errors.length) {
	console.error(`Runtime configuration is incomplete:\n${errors.map((error) => `- ${error}`).join('\n')}`);
	process.exitCode = 1;
} else console.log('Runtime configuration passed. No external requests were sent.');
