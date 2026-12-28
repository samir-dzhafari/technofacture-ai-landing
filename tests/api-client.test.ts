import assert from 'node:assert/strict';
import test from 'node:test';

import {createApiClient} from '../src/shared/api';

const base = 'https://diagnostic.example.invalid';
function memoryStorage() {
	const values = new Map<string, string>();

	return {
		getItem: (key: string) => values.get(key) ?? null,
		setItem: (key: string, value: string) => {
			values.set(key, value);
		},
		removeItem: (key: string) => {
			values.delete(key);
		},
		values,
	};
}
function reply(body: unknown = {}, status = 200) {
	return Response.json(body, {status});
}

test('blank API URL preserves local Next fetch arguments and does not read storage', async () => {
	const controller = new AbortController();
	const init: RequestInit = {method: 'POST', headers: {'X-Test': 'fixture'}, body: '{}', signal: controller.signal};
	const response = reply();
	const client = createApiClient({
		fetch: (input, options) => {
			assert.equal(input, '/api/diagnostic');
			assert.equal(options, init);

			return Promise.resolve(response);
		},
		storage: () => {
			throw new Error('must not read storage');
		},
	});
	assert.equal(await client('/api/diagnostic', init), response);
});

test('maps all routes and scopes private calls to one session without mutating caller data', async () => {
	const calls: {url: string; init: RequestInit}[] = [];
	const storage = memoryStorage();
	const client = createApiClient({
		baseUrl: ` ${base}/ `,
		storage: () => storage,
		fetch: (input, init) => {
			calls.push({url: String(input), init: init || {}});

			return Promise.resolve(
				String(input).endsWith('/session') ? reply({token: 'fixture-user-session'}) : reply(),
			);
		},
	});
	const headers = new Headers({'Content-Type': 'application/json', 'X-Result-Version': 'fixture-snapshot'});
	const body = JSON.stringify({answers: {company: {industry: 'MAN'}}, confirmConflict: false});
	const init = {method: 'POST', headers, body, credentials: 'include'} as const;
	const paths = [
		'/api/diagnostic',
		'/api/result',
		'/api/pdf',
		'/api/requests?id=fixture%2Frequest',
		'/api/events',
		'/api/statistics',
		'/api/demo',
	];
	for (const path of paths) await client(path, init);
	assert.deepEqual(
		calls.map(({url}) => url),
		[
			`${base}/api/v1/diagnostic/session`,
			`${base}/api/v1/diagnostic/complete`,
			`${base}/api/v1/diagnostic/result`,
			`${base}/api/v1/diagnostic/pdf`,
			`${base}/api/v1/diagnostic/requests?id=fixture%2Frequest`,
			`${base}/api/v1/diagnostic/events`,
			`${base}/api/v1/diagnostic/statistics`,
			`${base}/api/v1/diagnostic/demo`,
		],
	);
	const sessionCall = calls[0];
	assert.ok(sessionCall);
	assert.equal(sessionCall.init.body, '{}');
	assert.equal(sessionCall.init.method, 'POST');
	for (const [index, call] of calls.entries()) {
		assert.equal(call.init.credentials, 'omit');
		const auth = new Headers(call.init.headers).get('Authorization');
		assert.equal(auth, index > 0 && index < 6 ? 'Bearer fixture-user-session' : null);
		assert.ok(!call.url.includes('fixture-user-session'));

		if (index) assert.equal(call.init.body, body);
	}
	assert.equal(init.credentials, 'include');
	assert.equal(init.headers, headers);
	assert.equal(headers.has('Authorization'), false);
	assert.equal(init.body, body);
	assert.equal(storage.values.get(`tf-ai-session:${base}`), 'fixture-user-session');
});

test('concurrent private requests share pending session creation', async () => {
	let release: ((response: Response) => void) | undefined;
	let sessions = 0;
	let requests = 0;
	const client = createApiClient({
		baseUrl: base,
		fetch: (input) => {
			if (String(input).endsWith('/session')) {
				sessions++;

				return new Promise<Response>((resolve) => {
					release = resolve;
				});
			}
			requests++;

			return Promise.resolve(reply());
		},
	});
	const results = [client('/api/result'), client('/api/pdf'), client('/api/events', {method: 'POST', body: '{}'})];
	assert.equal(sessions, 1);
	assert.equal(requests, 0);
	assert.ok(release);
	release(reply({token: 'parallel-session'}));
	await Promise.all(results);
	assert.equal(sessions, 1);
	assert.equal(requests, 3);
});

test('session storage survives client reload and remains isolated per API URL', async () => {
	const storage = memoryStorage();
	const sessions: string[] = [];
	const request: typeof fetch = (input, init) => {
		const url = String(input);

		if (url.endsWith('/session')) {
			sessions.push(url);

			return Promise.resolve(reply({token: `session-${sessions.length}`}));
		}
		assert.equal(
			new Headers(init?.headers).get('Authorization'),
			url.startsWith(base) ? 'Bearer session-1' : 'Bearer session-2',
		);

		return Promise.resolve(reply());
	};
	await createApiClient({baseUrl: base, storage: () => storage, fetch: request})('/api/result');
	await createApiClient({baseUrl: `${base}/`, storage: () => storage, fetch: request})('/api/result');
	await createApiClient({baseUrl: 'https://another.example.invalid', storage: () => storage, fetch: request})(
		'/api/result',
	);
	assert.equal(sessions.length, 2);
});

test('blocked storage uses in-memory session without exposing it through URLs', async () => {
	let sessions = 0;
	const client = createApiClient({
		baseUrl: base,
		storage: () => {
			throw new Error('storage denied');
		},
		fetch: (input, init) => {
			assert.ok(!String(input).includes('memory-session'));

			if (String(input).endsWith('/session')) {
				sessions++;

				return Promise.resolve(reply({token: 'memory-session'}));
			}
			assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer memory-session');

			return Promise.resolve(reply());
		},
	});
	await client('/api/result');
	await client('/api/pdf');
	assert.equal(sessions, 1);
});

test('401 clears the session and returns the original response without replaying a mutation', async () => {
	const storage = memoryStorage();
	let sessions = 0;
	let writes = 0;
	const unauthorized = reply({error: 'expired'}, 401);
	const client = createApiClient({
		baseUrl: base,
		storage: () => storage,
		fetch: (input) => {
			if (String(input).endsWith('/session')) {
				sessions++;

				return Promise.resolve(reply({token: `session-${sessions}`}));
			}
			writes++;

			return Promise.resolve(writes === 1 ? unauthorized : reply());
		},
	});
	assert.equal(await client('/api/requests', {method: 'POST', body: '{"fixture":true}'}), unauthorized);
	assert.equal(sessions, 1);
	assert.equal(writes, 1);
	assert.equal(storage.values.size, 0);
	await client('/api/result');
	assert.equal(sessions, 2);
	assert.equal(writes, 2);
});

test('network and abort errors do not resend mutations or recreate a valid session', async () => {
	let sessions = 0;
	let writes = 0;
	const client = createApiClient({
		baseUrl: base,
		fetch: (input) => {
			if (String(input).endsWith('/session')) {
				sessions++;

				return Promise.resolve(reply({token: 'error-session'}));
			}
			writes++;
			throw writes === 1 ? new TypeError('network failure') : new DOMException('timeout', 'AbortError');
		},
	});
	await assert.rejects(client('/api/requests', {method: 'POST', body: '{}'}), /network failure/);
	await assert.rejects(client('/api/diagnostic', {method: 'POST', body: '{}'}), {name: 'AbortError'});
	assert.equal(writes, 2);
	assert.equal(sessions, 1);
});

test('failed session never sends private request and can recover on the next action', async () => {
	let sessions = 0;
	let requests = 0;
	const client = createApiClient({
		baseUrl: base,
		fetch: (input) => {
			if (String(input).endsWith('/session')) {
				sessions++;

				return Promise.resolve(sessions === 1 ? reply({}, 503) : reply({token: 'recovered-session'}));
			}
			requests++;

			return Promise.resolve(reply());
		},
	});
	await assert.rejects(client('/api/requests', {method: 'POST', body: '{}'}), /Не удалось начать/);
	assert.equal(requests, 0);
	await client('/api/result');
	assert.equal(sessions, 2);
	assert.equal(requests, 1);
});

test('public routes need no session and unrecognized routes cannot leak authentication', async () => {
	const urls: string[] = [];
	const client = createApiClient({
		baseUrl: base,
		fetch: (input, init) => {
			urls.push(String(input));
			assert.equal(new Headers(init?.headers).has('Authorization'), false);

			return Promise.resolve(reply());
		},
	});
	await client('/api/statistics', {headers: {Authorization: 'caller-authorization'}});
	await client('/api/demo');
	await assert.rejects(client('https://unrelated.example.invalid/api/result'), /Неизвестный адрес/);
	await assert.rejects(
		createApiClient({baseUrl: 'https://user:password@example.invalid'})('/api/result'),
		/Некорректный адрес/,
	);
	assert.equal(urls.length, 2);
});
