import assert from 'node:assert/strict';
import test from 'node:test';

import {body, HttpError} from '../src/server/http';

process.env.LOCAL_STORAGE_NAMESPACE = `http-tests-${process.pid}`;
process.env.ALLOW_LOCAL_STORAGE = 'true';
process.env.PUBLIC_URL = 'http://localhost:3000';

test('same origin accepts actual Host and rejects foreign or absent origins', async () => {
	const previous = process.env.PUBLIC_URL;
	delete process.env.PUBLIC_URL;
	try {
		const request = (origin?: string) =>
			new Request('http://localhost:3000/api/diagnostic', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Host: '127.0.0.1:3000',
					...(origin ? {Origin: origin} : {}),
				},
				body: '{"answers":{}}',
			});
		assert.deepEqual(await body(request('http://127.0.0.1:3000')), {answers: {}});
		await assert.rejects(
			body(request('https://foreign.example.invalid')),
			(error: unknown) => error instanceof HttpError && error.status === 403,
		);
		await assert.rejects(body(request()), (error: unknown) => error instanceof HttpError && error.status === 403);
		process.env.PUBLIC_URL = 'https://landing.example.invalid';
		assert.deepEqual(await body(request('https://landing.example.invalid')), {answers: {}});
		await assert.rejects(
			body(request('http://127.0.0.1:3000')),
			(error: unknown) => error instanceof HttpError && error.status === 403,
		);
	} finally {
		if (previous === undefined) delete process.env.PUBLIC_URL;
		else process.env.PUBLIC_URL = previous;
	}
});
test('body size and JSON shape are validated before domain execution', async () => {
	const request = (payload: string) =>
		new Request('http://localhost:3000/api/diagnostic', {
			method: 'POST',
			headers: {'Content-Type': 'application/json', Origin: 'http://localhost:3000'},
			body: payload,
		});
	await assert.rejects(
		body(request('x'.repeat(20001))),
		(error: unknown) => error instanceof HttpError && error.status === 413,
	);
	await assert.rejects(
		body(request('invalid')),
		(error: unknown) => error instanceof HttpError && error.status === 400,
	);
	await assert.rejects(body(request('[]')), (error: unknown) => error instanceof HttpError && error.status === 400);
});

test('global intake rate limit cannot be bypassed by omitting or changing cookies', async () => {
	for (let i = 0; i < 30; i += 1)
		await body(
			new Request('http://localhost:3000/api/requests', {
				method: 'POST',
				headers: {
					Origin: 'http://localhost:3000',
					'Content-Type': 'application/json',
					Cookie: `different=${i}`,
				},
				body: '{}',
			}),
		);
	await assert.rejects(
		body(
			new Request('http://localhost:3000/api/requests', {
				method: 'POST',
				headers: {Origin: 'http://localhost:3000', 'Content-Type': 'application/json'},
				body: '{}',
			}),
		),
		(error: unknown) => error instanceof HttpError && error.status === 429,
	);
});
