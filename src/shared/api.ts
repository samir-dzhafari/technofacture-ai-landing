type SessionStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
interface ApiClientOptions {
	baseUrl?: string;
	fetch?: typeof fetch;
	storage?: () => SessionStorage | undefined;
}

const routes: Record<string, string> = {
	'/api/diagnostic': 'complete',
	'/api/result': 'result',
	'/api/pdf': 'pdf',
	'/api/requests': 'requests',
	'/api/events': 'events',
	'/api/statistics': 'statistics',
	'/api/demo': 'demo',
};

function browserStorage(): SessionStorage | undefined {
	if (typeof window === 'undefined') return undefined;

	return window.sessionStorage;
}

export function createApiClient({
	baseUrl = '',
	fetch: request = (...args) => globalThis.fetch(...args),
	storage = browserStorage,
}: ApiClientOptions = {}) {
	const base = baseUrl.trim().replace(/\/+$/, '');
	const storageKey = `tf-ai-session:${base}`;
	let token: string | undefined;
	let rejectedToken: string | undefined;
	let session: Promise<string> | undefined;

	function readToken() {
		if (token) return token;
		try {
			const saved = storage()?.getItem(storageKey);
			token = saved && saved !== rejectedToken ? saved : undefined;
		} catch {}

		return token;
	}

	function saveToken(value: string) {
		token = value;
		try {
			storage()?.setItem(storageKey, value);
		} catch {}
	}

	function clearToken(value: string) {
		if (token !== value) return;
		token = undefined;
		rejectedToken = value;
		try {
			storage()?.removeItem(storageKey);
		} catch {}
	}

	async function sessionToken() {
		const saved = readToken();

		if (saved) return saved;

		if (!session)
			session = (async () => {
				const response = await request(`${base}/api/v1/diagnostic/session`, {
					method: 'POST',
					credentials: 'omit',
					headers: {'Content-Type': 'application/json'},
					body: '{}',
				});

				if (!response.ok) throw new Error('Не удалось начать диагностику. Попробуйте позже.');
				const value = (await response.json()) as {token?: unknown} | null;

				if (!value || typeof value.token !== 'string' || !value.token)
					throw new Error('Не удалось начать диагностику. Попробуйте позже.');
				saveToken(value.token);

				return value.token;
			})().finally(() => {
				session = undefined;
			});

		return session;
	}

	return async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
		if (!base) return request(path, init);
		const query = path.indexOf('?');
		const route = query === -1 ? path : path.slice(0, query);
		const target = routes[route];

		if (!target) throw new Error('Неизвестный адрес диагностики.');
		const url = new URL(base);

		if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
			throw new Error('Некорректный адрес сервиса диагностики.');
		const headers = new Headers(init?.headers);
		const privateRoute = target !== 'statistics' && target !== 'demo';
		const bearer = privateRoute ? await sessionToken() : undefined;

		if (bearer) headers.set('Authorization', `Bearer ${bearer}`);
		else headers.delete('Authorization');
		const response = await request(`${base}/api/v1/diagnostic/${target}${query === -1 ? '' : path.slice(query)}`, {
			...init,
			headers,
			credentials: 'omit',
		});

		// Returning 401 leaves the user action in control; mutations are never replayed.
		if (response.status === 401 && bearer) clearToken(bearer);

		return response;
	};
}

export const apiFetch = createApiClient({baseUrl: process.env.NEXT_PUBLIC_DIAGNOSTIC_API_URL || ''});
