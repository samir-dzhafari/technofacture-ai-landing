import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import test from 'node:test';

import {evaluate, sample} from '../src/domain/diagnostic/engine';
import {aggregateSnapshots, internalFunnel, recordEvent} from '../src/server/analytics';
import {validateCaptcha} from '../src/server/captcha';
import type {Session, Snapshot} from '../src/server/contracts';
import {transaction} from '../src/server/store';

process.env.LOCAL_STORAGE_NAMESPACE = `analytics-tests-${process.pid}`;
process.env.ALLOW_LOCAL_STORAGE = 'true';

test('aggregate fallback and multi-select denominators exclude unknown answers', () => {
	const rows: Snapshot[] = Array.from({length: 35}, (_, i) => {
		const answers = sample();
		answers.company.industry = i < 10 ? 'FIN' : 'MAN';
		answers[2] = {ids: i < 5 ? ['U'] : i < 20 ? ['DOC', 'CS'] : ['DOC']};

		if (i < 10) answers[5] = {ids: ['DU']};
		const result = evaluate(answers);
		assert.ok(result.status === 'ok');

		return {
			id: String(i),
			owner: String(i),
			createdAt: new Date().toISOString(),
			fingerprint: 'test',
			answers,
			result,
		};
	});
	const result = aggregateSnapshots(rows, {industry: 'FIN', size: 'N2'});
	assert.equal(result.published, true);
	assert.equal(result.group, 'Общая выборка');
	assert.ok(result.answers);
	assert.deepEqual(result.answers[2]?.CS, {numerator: 15, denominator: 30, share: 0.5});
	assert.equal(result.directions.D, undefined);
	for (const row of rows) row.answers.company.industry = 'MAN';
	assert.equal(aggregateSnapshots(rows, {industry: 'MAN', size: 'N2'}).group, 'Отрасль и размер');
	assert.equal(aggregateSnapshots(rows.slice(0, 29)).published, false);
});
test('start creates research session before completion and internal funnel deduplicates sessions', async () => {
	const owner = randomUUID();
	await recordEvent(owner, {event: 'start'});
	assert.ok(await transaction((store) => store.get<Session>('session', owner)));
	const at = '2000-01-01T00:00:00.000Z';
	await transaction(async (store) => {
		const events = [
			{event: 'start', at},
			{event: 'start', at},
			{event: 'step_view', at, step: 1},
			{event: 'step_answer', at, step: 1},
			{event: 'step_view', at, step: 2},
			{event: 'complete', at: '2000-01-01T00:00:10.000Z'},
		];
		for (const event of events) {
			const id = randomUUID();
			await store.put('event', id, owner, {...event, id, session: owner});
		}
	});
	const result = await internalFunnel(at, '2000-01-02T00:00:00.000Z');
	assert.equal(result.started, 1);
	assert.equal(result.completed, 1);
	assert.equal(result.completionRate, 1);
	assert.equal(result.medianMs, 10000);
	assert.equal(result.steps[1]?.dropped, 1);
});
test('live CAPTCHA fails closed and validates only mocked accepted tokens', async () => {
	const previous = {...process.env},
		originalFetch = globalThis.fetch;
	try {
		process.env.DELIVERY_MODE = 'live';
		process.env.CAPTCHA_ENABLED = 'false';
		await validateCaptcha({});
		process.env.CAPTCHA_ENABLED = 'true';
		delete process.env.YANDEX_CAPTCHA_SERVER_KEY;
		await assert.rejects(validateCaptcha({captchaToken: 'test'}));
		process.env.YANDEX_CAPTCHA_SERVER_KEY = 'test-secret';
		await assert.rejects(validateCaptcha({}));
		globalThis.fetch = () => Promise.resolve(Response.json({status: 'failed'}));
		await assert.rejects(validateCaptcha({captchaToken: 'test'}));
		globalThis.fetch = () => Promise.resolve(Response.json({status: 'ok'}));
		await validateCaptcha({captchaToken: 'test'});
	} finally {
		globalThis.fetch = originalFetch;
		for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
		Object.assign(process.env, previous);
	}
});
