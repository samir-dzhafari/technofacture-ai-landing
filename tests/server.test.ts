import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import test, {after} from 'node:test';

import {sample} from '../src/domain/diagnostic/engine';
import {processJobs} from '../src/jobs/process';
import {recordEvent, statistics} from '../src/server/analytics';
import {deliverSubmission, submissionsBody} from '../src/server/delivery';
import {complete, getSnapshot} from '../src/server/diagnostic';
import {getPdf, plan} from '../src/server/pdf';
import {acceptLead, createLead, getLead, validateLead} from '../src/server/requests';
import {closeStore, transaction} from '../src/server/store';
import {nextRussianWorkingDates} from '../src/shared/russian-working-calendar';

process.env.LOCAL_STORAGE_NAMESPACE = 'test-store';
process.env.ALLOW_LOCAL_STORAGE = 'true';
process.env.DELIVERY_MODE = 'local';
after(closeStore);

test('immutable snapshots, idempotent completion, ownership, real Cyrillic PDF and local independent jobs', async () => {
	const owner = `test-${randomUUID()}`,
		answers = sample();
	const first = await complete(owner, answers),
		repeated = await complete(owner, answers);
	assert.ok(first.status === 'ok' && repeated.status === 'ok');
	assert.equal(first.snapshotId, repeated.snapshotId);
	const concurrent = await Promise.all(Array.from({length: 8}, () => complete(owner, answers)));
	assert.ok(concurrent.every((item) => item.status === 'ok' && item.snapshotId === first.snapshotId));
	const pdf = await getPdf(owner);
	assert.equal(pdf.subarray(0, 4).toString(), '%PDF');
	assert.ok(pdf.length > 10000);
	assert.deepEqual(await getPdf(owner), pdf);
	assert.equal(plan(first.result).length, 3);
	await assert.rejects(getSnapshot('another-owner', first.snapshotId));
	const input = validateLead({
		type: 'REPORT',
		snapshotId: first.snapshotId,
		email: 'test@example.invalid',
		consent: true,
		idempotencyKey: randomUUID(),
	});
	const lead = await createLead(owner, input),
		duplicate = await createLead(owner, input);
	assert.equal(lead.id, duplicate.id);
	const deliveryMode = process.env.DELIVERY_MODE;
	const captchaEnabled = process.env.CAPTCHA_ENABLED;
	process.env.DELIVERY_MODE = 'live';
	process.env.CAPTCHA_ENABLED = 'true';
	try {
		assert.equal((await acceptLead(owner, input as unknown as Record<string, unknown>)).id, lead.id);
		await assert.rejects(acceptLead(owner, {...input, email: 'different@example.invalid'}));
		await assert.rejects(acceptLead(owner, {...input, idempotencyKey: randomUUID()}));
	} finally {
		process.env.DELIVERY_MODE = deliveryMode;

		if (captchaEnabled === undefined) delete process.env.CAPTCHA_ENABLED;
		else process.env.CAPTCHA_ENABLED = captchaEnabled;
	}

	await assert.rejects(createLead(owner, {...input, email: 'changed@example.invalid'}));
	await processJobs(3, lead.id);
	const delivered = await getLead(owner, lead.id);
	assert.equal(delivered.pdfStatus, 'ready');
	assert.equal(delivered.emailStatus, 'simulated');
	assert.equal(delivered.submissionStatus, 'simulated');
	answers[5] = {ids: ['D4']};
	const updated = await complete(owner, answers);
	assert.ok(updated.status === 'ok');
	assert.notEqual(updated.snapshotId, first.snapshotId);
	assert.equal((await getSnapshot(owner, first.snapshotId)).answers[5]?.ids[0], 'D2');
});
test('lead validation rejects missing consent, spam and past meeting dates', () => {
	const base = {
		type: 'REPORT',
		snapshotId: randomUUID(),
		email: 'test@example.invalid',
		consent: true,
		idempotencyKey: randomUUID(),
	};
	assert.throws(() => validateLead({...base, consent: false}));
	assert.throws(() => validateLead({...base, email: 'bad'}));
	assert.throws(() => validateLead({...base, email: `person@${'x'.repeat(240)}.invalid`}));
	assert.throws(() => validateLead({...base, website: 'bot'}));
	assert.throws(() =>
		validateLead({
			...base,
			type: 'MEETING',
			name: 'Имя',
			surname: 'Фамилия',
			company: 'Компания',
			position: 'Директор',
			phone: '+79999999999',
			date: '2020-01-01',
			time: '10:00',
		}),
	);
	const meeting = {
		...base,
		type: 'MEETING',
		name: 'Имя',
		surname: 'Фамилия',
		company: 'Компания',
		position: 'Директор',
		date: nextRussianWorkingDates(Date.now())[0],
		time: '12:00',
	};
	assert.throws(() => validateLead({...meeting, phone: '+7 (999) 123'}));
	assert.doesNotThrow(() => validateLead({...meeting, phone: '+44 20 7946 0018'}));
});
test('meeting validation rejects holidays and unknown years but accepts transferred working Saturdays', () => {
	const originalNow = Date.now;
	const body = {
		type: 'MEETING',
		snapshotId: randomUUID(),
		idempotencyKey: randomUUID(),
		email: 'test@example.invalid',
		consent: true,
		name: 'Имя',
		surname: 'Фамилия',
		company: 'Компания',
		position: 'Директор',
		phone: '+79999999999',
		time: '12:00',
	};
	try {
		Date.now = () => Date.parse('2026-12-28T10:00:00+03:00');
		for (const date of ['2026-12-31', '2027-01-01', '2027-01-09', '2027-02-22', '2027-02-23'])
			assert.throws(() => validateLead({...body, date}), /рабочую дату/);
		assert.doesNotThrow(() => validateLead({...body, date: '2027-01-11'}));
		assert.doesNotThrow(() => validateLead({...body, date: '2027-02-20'}));
		Date.now = () => Date.parse('2027-12-28T10:00:00+03:00');
		assert.throws(() => validateLead({...body, date: '2028-01-10'}), /рабочую дату/);
	} finally {
		Date.now = originalNow;
	}
});

test('only approved anonymous analytics fields are stored; public statistics are gated', async () => {
	const owner = `test-${randomUUID()}`;
	await recordEvent(owner, {event: 'start', email: 'secret@example.invalid', comment: 'Private text', step: 999});
	const events = await transaction((store) => store.list<Record<string, unknown>>('event', owner));
	assert.equal(events.length, 1);
	assert.deepEqual(Object.keys(events[0] ?? {}).sort(), ['at', 'event', 'id', 'session']);
	assert.equal((await statistics()).published, false);
});
function meetingInput(snapshotId: string) {
	return validateLead({
		type: 'MEETING',
		snapshotId,
		email: 'test@example.invalid',
		consent: true,
		idempotencyKey: randomUUID(),
		name: 'Имя',
		surname: 'Фамилия',
		phone: '+79999999999',
		company: 'Компания',
		position: 'Директор',
		date: nextRussianWorkingDates(Date.now())[0],
		time: '12:00',
	});
}

test('submission adapter budgets Unicode context and requires acknowledged success', async () => {
	const owner = `test-${randomUUID()}`,
		result = await complete(owner, sample());
	assert.ok(result.status === 'ok');
	const snapshot = await getSnapshot(owner);
	const lead = await createLead(owner, meetingInput(result.snapshotId));
	const previous = {...process.env},
		originalFetch = globalThis.fetch;
	try {
		Object.assign(process.env, {
			PUBLIC_URL: 'https://landing.example.invalid',
			CONSENT_VERSION: 'test',
			DELIVERY_MODE: 'live',
			SUBMISSIONS_API_URL: 'https://api.example.invalid',
		});
		const form = submissionsBody(lead, snapshot);
		const message = String(form.get('message'));
		assert.equal(form.get('page_url'), 'https://landing.example.invalid/');
		assert.equal(form.get('name'), 'Имя Фамилия');
		assert.equal(form.get('phone'), '+79999999999');
		assert.equal(form.get('request_type'), 'MEETING');
		assert.equal(form.get('submission_id'), lead.id);
		for (const value of [
			'Источник: лендинг «ИИ без иллюзий»',
			'Тип: MEETING',
			snapshot.id,
			snapshot.result.rule_version,
			`${lead.date} ${lead.time}`,
			'МСК',
			'Компания: Компания',
			'Должность: Директор',
			snapshot.result.profile.name,
			'MAN/N2',
		])
			assert.ok(message.includes(value), value);
		assert.ok(Array.from(message).length <= 250);
		const company = '🏭'.repeat(140),
			position = '👩‍💻'.repeat(100);
		const longLead = {...lead, company, position};
		const longSnapshot = {
			...snapshot,
			result: {...snapshot.result, profile: {...snapshot.result.profile, name: 'Прагматик 🧑‍🚀'.repeat(50)}},
		};
		const compact = String(submissionsBody(longLead, longSnapshot).get('message'));
		assert.equal(Array.from(compact).length, 250);
		assert.ok(compact.includes('…'));
		assert.ok(compact.startsWith('Источник: лендинг «ИИ без иллюзий»\nТип: MEETING'));
		for (const value of [
			snapshot.id,
			snapshot.result.rule_version,
			`${lead.date} ${lead.time}`,
			'Компания:',
			'Должность:',
			'Профиль:',
			'MAN/N2',
		])
			assert.ok(compact.includes(value), value);
		assert.equal(longLead.company, company);
		assert.equal(longLead.position, position);
		process.env.PUBLIC_URL = 'http://127.0.0.1:3000';
		assert.equal(submissionsBody(lead, snapshot).get('page_url'), 'http://127.0.0.1:3000/');
		let attempted = false;
		globalThis.fetch = () => {
			attempted = true;

			return Promise.reject(new Error('Unexpected request'));
		};
		process.env.PUBLIC_URL = 'http://landing.example.invalid';
		assert.deepEqual(await deliverSubmission(lead, snapshot), {status: 'blocked'});
		Object.assign(process.env, {NODE_ENV: 'production', PUBLIC_URL: 'http://127.0.0.1:3000'});
		assert.deepEqual(await deliverSubmission(lead, snapshot), {status: 'blocked'});
		process.env.PUBLIC_URL = 'https://landing.example.invalid';
		delete process.env.SUBMISSIONS_REPORT_EMAIL_ONLY;
		assert.deepEqual(await deliverSubmission({...lead, type: 'REPORT'}, snapshot), {status: 'blocked'});
		assert.equal(attempted, false);
		globalThis.fetch = () => Promise.resolve(Response.json({submission_id: 'accepted-id'}, {status: 201}));
		assert.deepEqual(await deliverSubmission(lead, snapshot), {status: 'sent', submissionId: 'accepted-id'});
		globalThis.fetch = () =>
			Promise.resolve(Response.json({code: 'processing_failed', submission_id: 'correlation-id'}, {status: 502}));
		assert.deepEqual(await deliverSubmission(lead, snapshot), {
			status: 'uncertain',
			submissionId: 'correlation-id',
		});
		for (const payload of [{}, {submission_id: ''}, {submission_id: '  '}, {submission_id: 123}]) {
			globalThis.fetch = () => Promise.resolve(Response.json(payload));
			assert.deepEqual(await deliverSubmission(lead, snapshot), {status: 'uncertain'});
		}
		globalThis.fetch = () => Promise.resolve(new Response('invalid json', {status: 200}));
		assert.deepEqual(await deliverSubmission(lead, snapshot), {status: 'uncertain'});
		globalThis.fetch = () => Promise.reject(new Error('timeout'));
		assert.deepEqual(await deliverSubmission(lead, snapshot), {status: 'uncertain'});
	} finally {
		globalThis.fetch = originalFetch;
		for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
		Object.assign(process.env, previous);
	}
});

test('uncertain upstream processing retains correlation without automatic resend', async () => {
	const owner = `test-${randomUUID()}`,
		result = await complete(owner, sample());
	assert.ok(result.status === 'ok');
	const lead = await createLead(owner, meetingInput(result.snapshotId));
	const previous = {...process.env},
		originalFetch = globalThis.fetch;
	let attempts = 0;
	try {
		Object.assign(process.env, {
			DELIVERY_MODE: 'live',
			PUBLIC_URL: 'https://landing.example.invalid',
			SUBMISSIONS_API_URL: 'https://api.example.invalid',
			CONSENT_VERSION: 'test',
		});
		globalThis.fetch = () => {
			attempts++;

			return Promise.resolve(Response.json({code: 'processing_failed', submission_id: lead.id}, {status: 502}));
		};
		assert.equal(await processJobs(1, lead.id), 1);
		const stored = await getLead(owner, lead.id);
		assert.equal(stored.submissionStatus, 'uncertain');
		assert.equal(stored.submissionId, lead.id);
		assert.equal(await processJobs(1, lead.id), 0);
		assert.equal(attempts, 1);
	} finally {
		globalThis.fetch = originalFetch;
		for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
		Object.assign(process.env, previous);
	}
});

test('scoped live development jobs process only the requested lead and never resend a completed job', async () => {
	const owner = `test-${randomUUID()}`;
	const result = await complete(owner, sample());
	assert.ok(result.status === 'ok');
	const create = () =>
		createLead(
			owner,
			validateLead({
				type: 'REPORT',
				snapshotId: result.snapshotId,
				email: 'test@example.invalid',
				consent: true,
				idempotencyKey: randomUUID(),
			}),
		);
	const lead = await create(),
		unrelated = await create();
	const previous = {...process.env},
		originalFetch = globalThis.fetch;
	let attempts = 0;
	Object.assign(process.env, {
		NODE_ENV: 'development',
		DELIVERY_MODE: 'live',
		PUBLIC_URL: 'http://127.0.0.1:3000',
		SUBMISSIONS_API_URL: 'https://api.example.invalid',
		SUBMISSIONS_REPORT_EMAIL_ONLY: 'true',
		CONSENT_VERSION: 'test',
		SMTP_HOST: '',
	});
	globalThis.fetch = () => {
		attempts++;

		return Promise.resolve(Response.json({submission_id: 'accepted-local-test'}, {status: 201}));
	};
	try {
		assert.equal(await processJobs(3, lead.id), 3);
		assert.equal((await getLead(owner, lead.id)).submissionStatus, 'sent');
		assert.equal((await getLead(owner, unrelated.id)).submissionStatus, 'pending');
		assert.equal(await processJobs(3, lead.id), 0);
		assert.equal(attempts, 1);
	} finally {
		globalThis.fetch = originalFetch;
		for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
		Object.assign(process.env, previous);
	}
});

test('REPORT backend email and CRM keep independent states and never resend ambiguous jobs', async () => {
	const owner = `test-${randomUUID()}`;
	const completion = await complete(owner, sample());
	assert.ok(completion.status === 'ok');
	const previous = {...process.env},
		originalFetch = globalThis.fetch;
	const attempts = {email: 0, submission: 0};
	try {
		Object.assign(process.env, {
			DELIVERY_MODE: 'live',
			PUBLIC_URL: 'https://landing.example.invalid',
			SUBMISSIONS_API_URL: 'https://backend.example.invalid',
			SUBMISSIONS_REPORT_EMAIL_ONLY: 'true',
			REPORT_EMAIL_API_TOKEN: 'test-report-email-token-not-a-real-secret',
			CONSENT_VERSION: 'test',
		});
		for (const failing of ['email', 'submission'] as const) {
			const lead = await createLead(
				owner,
				validateLead({
					type: 'REPORT',
					snapshotId: completion.snapshotId,
					email: 'visitor@example.invalid',
					consent: true,
					idempotencyKey: randomUUID(),
				}),
			);
			const expectedPdf = await getPdf(owner, lead.snapshotId);
			globalThis.fetch = async (input, init) => {
				const email = String(input).endsWith('/report-emails');
				const channel = email ? 'email' : 'submission';
				attempts[channel]++;
				assert.ok(init?.body instanceof FormData);
				assert.equal(init.body.get('submission_id'), lead.id);

				if (email) {
					const file = init.body.get('file');
					assert.ok(file instanceof File);
					assert.deepEqual(Buffer.from(await file.arrayBuffer()), expectedPdf);
				}

				return channel === failing
					? Response.json(
							{code: email ? 'email_failed' : 'processing_failed', submission_id: lead.id},
							{status: 502},
						)
					: Response.json({status: 'success', submission_id: lead.id});
			};
			assert.equal(await processJobs(3, lead.id), 3);
			const stored = await getLead(owner, lead.id);
			assert.equal(stored.pdfStatus, 'ready');
			assert.equal(stored.emailStatus, failing === 'email' ? 'uncertain' : 'sent');
			assert.equal(stored.submissionStatus, failing === 'submission' ? 'uncertain' : 'sent');
			assert.equal(await processJobs(3, lead.id), 0);
		}
		assert.deepEqual(attempts, {email: 2, submission: 2});
	} finally {
		globalThis.fetch = originalFetch;
		for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
		Object.assign(process.env, previous);
	}
});
