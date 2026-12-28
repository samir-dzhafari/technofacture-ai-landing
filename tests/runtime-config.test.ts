import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';

const runtime = {
	NODE_ENV: 'production' as const,
	PUBLIC_URL: 'https://landing.example.invalid',
	DATABASE_URL: 'postgres://fixture:fixture@localhost/fixture',
	SUBMISSIONS_API_URL: 'https://backend.example.invalid',
	CONSENT_VERSION: 'fixture-v1',
	REPORT_EMAIL_API_TOKEN: 'test-report-email-token-not-a-real-secret',
	SUBMISSIONS_REPORT_EMAIL_ONLY: 'true',
	DELIVERY_MODE: 'live',
	ALLOW_LOCAL_STORAGE: 'false',
};

function check(overrides: Record<string, string> = {}) {
	return spawnSync(process.execPath, ['scripts/check-runtime-env.mjs'], {
		cwd: process.cwd(),
		env: {...runtime, ...overrides},
		encoding: 'utf8',
	});
}

test('live runtime uses backend email token and requires no landing SMTP credentials', () => {
	const result = check();
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /No external requests were sent/);
	assert.equal(check({REPORT_EMAIL_API_TOKEN: ` ${runtime.REPORT_EMAIL_API_TOKEN}\n`}).status, 0);
});

test('runtime rejects absent or short mail API token without printing its value', () => {
	for (const token of ['', 'short-fixture', 'é'.repeat(32), 'a'.repeat(32) + ' space']) {
		const result = check({REPORT_EMAIL_API_TOKEN: token});
		assert.equal(result.status, 1);
		assert.match(result.stderr, /REPORT_EMAIL_API_TOKEN/);

		if (token) assert.ok(!result.stderr.includes(token));
	}
});

test('runtime blocks a release that would skip REPORT CRM forwarding', () => {
	const result = check({SUBMISSIONS_REPORT_EMAIL_ONLY: 'false'});
	assert.equal(result.status, 1);
	assert.match(result.stderr, /SUBMISSIONS_REPORT_EMAIL_ONLY/);
});
