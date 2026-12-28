import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type {TestContext} from 'node:test';
import test from 'node:test';

import type {Lead} from '../src/server/contracts';
import {deliverEmail} from '../src/server/delivery';

const token = 'test-report-email-token-not-a-real-secret';
const pdf = Buffer.from('%PDF-1.7\nLocal delivery fixture\n%%EOF');
const lead: Lead = {
	type: 'REPORT',
	id: randomUUID(),
	owner: 'test-owner',
	snapshotId: randomUUID(),
	idempotencyKey: randomUUID(),
	createdAt: new Date().toISOString(),
	email: 'visitor@example.invalid',
	consent: true,
	consentVersion: 'consent-fixture-v1',
	pdfStatus: 'ready',
	emailStatus: 'pending',
	submissionStatus: 'pending',
};

function configure(t: TestContext) {
	const values = {
		DELIVERY_MODE: 'live',
		SUBMISSIONS_API_URL: 'https://backend.example.invalid',
		REPORT_EMAIL_API_TOKEN: token,
		CONSENT_VERSION: 'current-consent-v2',
	};
	const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
	const fetch = globalThis.fetch;
	Object.assign(process.env, values);
	t.after(() => {
		globalThis.fetch = fetch;
		for (const [key, value] of Object.entries(previous))
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
	});
}

test('report email uses authenticated backend multipart with the immutable PDF and consent', async (t) => {
	configure(t);
	process.env.REPORT_EMAIL_API_TOKEN = ` ${token}\n`;
	let attempts = 0;
	globalThis.fetch = async (input, init) => {
		attempts++;
		assert.equal(String(input), 'https://backend.example.invalid/api/v1/report-emails');
		assert.equal(init?.method, 'POST');
		assert.equal(new Headers(init.headers).get('authorization'), `Bearer ${token}`);
		assert.equal(init.cache, 'no-store');
		const body = init.body;
		assert.ok(body instanceof FormData);
		assert.equal(body.get('submission_id'), lead.id);
		assert.equal(body.get('email'), lead.email);
		assert.equal(body.get('personal_data_consent'), 'true');
		assert.equal(body.get('consent_version'), lead.consentVersion);
		assert.equal(body.get('name'), null);
		assert.equal(body.get('phone'), null);
		const file = body.get('file');
		assert.ok(file instanceof File);
		assert.equal(file.name, 'ai-diagnostic.pdf');
		assert.equal(file.type, 'application/pdf');
		assert.deepEqual(Buffer.from(await file.arrayBuffer()), pdf);

		return Response.json({status: 'success', submission_id: lead.id});
	};
	assert.equal(await deliverEmail(lead, pdf), 'sent');
	assert.equal(attempts, 1);
});

test('report email never sends without safe configuration or a valid PDF', async (t) => {
	configure(t);
	let attempts = 0;
	globalThis.fetch = () => {
		attempts++;

		return Promise.reject(new Error('Unexpected external call'));
	};
	process.env.DELIVERY_MODE = 'local';
	assert.equal(await deliverEmail(lead, pdf), 'simulated');
	process.env.DELIVERY_MODE = 'live';
	for (const value of ['', 'short', 'é'.repeat(32), 'a'.repeat(32) + ' space']) {
		process.env.REPORT_EMAIL_API_TOKEN = value;
		assert.equal(await deliverEmail(lead, pdf), 'blocked');
	}
	process.env.REPORT_EMAIL_API_TOKEN = token;
	for (const value of [
		'',
		'http://backend.example.invalid',
		'https://user:pass@backend.example.invalid',
		'https://backend.example.invalid/?token=test',
	]) {
		process.env.SUBMISSIONS_API_URL = value;
		assert.equal(await deliverEmail(lead, pdf), 'blocked');
	}
	process.env.SUBMISSIONS_API_URL = 'https://backend.example.invalid';
	assert.equal(await deliverEmail(lead, Buffer.from('not a PDF')), 'blocked');
	assert.equal(await deliverEmail(lead, Buffer.alloc(5 * 1024 * 1024 + 1)), 'blocked');
	assert.equal(await deliverEmail({...lead, type: 'MEETING'}, pdf), 'blocked');
	assert.equal(attempts, 0);
});

test('report email requires its exact acknowledgement and never retries ambiguous delivery', async (t) => {
	configure(t);
	let attempts = 0;
	for (const [status, payload, expected] of [
		[200, {status: 'success', submission_id: 'different-request'}, 'uncertain'],
		[200, {submission_id: lead.id}, 'uncertain'],
		[200, {status: 'success'}, 'uncertain'],
		[401, {code: 'unauthorized'}, 'blocked'],
		[400, {code: 'validation_failed'}, 'failed'],
		[413, {code: 'payload_too_large'}, 'failed'],
		[503, {code: 'email_unavailable'}, 'blocked'],
		[502, {code: 'email_failed', submission_id: lead.id}, 'uncertain'],
	] as const) {
		globalThis.fetch = () => {
			attempts++;

			return Promise.resolve(Response.json(payload, {status}));
		};
		const before = attempts;
		assert.equal(await deliverEmail(lead, pdf), expected);
		assert.equal(attempts, before + 1);
	}
	globalThis.fetch = () => Promise.resolve(new Response('invalid json'));
	assert.equal(await deliverEmail(lead, pdf), 'uncertain');
	globalThis.fetch = () => {
		attempts++;

		return Promise.reject(new Error('Connection lost after the backend might have sent the email'));
	};
	const before = attempts;
	assert.equal(await deliverEmail(lead, pdf), 'uncertain');
	assert.equal(attempts, before + 1);
});
