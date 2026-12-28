import {cookies} from 'next/headers';
import {createHash, randomBytes} from 'node:crypto';

import {transaction} from './store';

export class HttpError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
	}
}
export const privateHeaders = {'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow'};
export function json(value: unknown, status = 200) {
	return Response.json(value, {status, headers: privateHeaders});
}
export async function owner(create = false): Promise<string> {
	const jar = await cookies();
	let token = jar.get('tf_diagnostic')?.value;

	if (!token && create) {
		token = randomBytes(32).toString('hex');
		jar.set('tf_diagnostic', token, {
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production' && process.env.PUBLIC_URL?.startsWith('https://'),
			sameSite: 'lax',
			path: '/',
			maxAge: 86400 * 30,
		});
	}

	if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new HttpError(401, 'Сессия не найдена. Пройдите диагностику.');

	return createHash('sha256').update(token).digest('hex');
}
export async function rateLimit(key: string, limit = 30): Promise<void> {
	await transaction(async (store) => {
		const now = Date.now();
		const current = await store.get<{count: number; until: number}>('rate', key);
		const next =
			!current || current.until < now ? {count: 1, until: now + 60000} : {...current, count: current.count + 1};

		if (next.count > limit) throw new HttpError(429, 'Слишком много запросов. Повторите через минуту.');
		await store.put('rate', key, key, next);
	});
}
export async function body(request: Request): Promise<Record<string, unknown>> {
	const origin = request.headers.get('origin');

	const expectedOrigin = process.env.PUBLIC_URL
		? new URL(process.env.PUBLIC_URL).origin
		: `${new URL(request.url).protocol}//${request.headers.get('host') ?? new URL(request.url).host}`;

	if (!origin || origin !== expectedOrigin) throw new HttpError(403, 'Источник запроса не разрешён.');

	await rateLimit('ingress:all', 1000);
	const pathname = new URL(request.url).pathname;
	await rateLimit(
		`ingress:${pathname}`,
		pathname === '/api/requests' ? 30 : pathname === '/api/diagnostic' ? 60 : 600,
	);

	if (!request.headers.get('content-type')?.includes('application/json')) throw new HttpError(415, 'Требуется JSON.');

	if (Number(request.headers.get('content-length') ?? '0') > 20000)
		throw new HttpError(413, 'Слишком большой запрос.');
	const reader = request.body?.getReader();

	if (!reader) throw new HttpError(400, 'Пустой запрос.');
	const chunks: Uint8Array[] = [];
	let size = 0;
	let chunk = await reader.read();
	while (!chunk.done) {
		size += chunk.value.byteLength;

		if (size > 20000) {
			await reader.cancel();
			throw new HttpError(413, 'Слишком большой запрос.');
		}
		chunks.push(chunk.value);
		chunk = await reader.read();
	}
	const text = Buffer.concat(chunks).toString('utf8');
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		throw new HttpError(400, 'Некорректный JSON.');
	}

	if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'Некорректный запрос.');

	return value as Record<string, unknown>;
}
export async function route(callback: () => Promise<Response>): Promise<Response> {
	try {
		return await callback();
	} catch (error) {
		return json(
			{error: error instanceof HttpError ? error.message : 'Не удалось обработать запрос. Повторите позже.'},
			error instanceof HttpError ? error.status : 503,
		);
	}
}
