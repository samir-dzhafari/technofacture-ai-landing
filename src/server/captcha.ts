import {HttpError} from './http';

// Tokens are validated once at intake and never persisted with contacts or analytics.
export async function validateCaptcha(input: Record<string, unknown>): Promise<void> {
	if (process.env.DELIVERY_MODE !== 'live' || process.env.CAPTCHA_ENABLED !== 'true') return;
	const secret = process.env.YANDEX_CAPTCHA_SERVER_KEY;

	if (!secret) throw new HttpError(503, 'Отправка временно недоступна: защита формы ещё не настроена.');
	const token = input.captchaToken;

	if (typeof token !== 'string' || !token || token.length > 5000)
		throw new HttpError(403, 'Подтвердите проверку защиты формы.');
	let valid = false;
	try {
		const response = await fetch('https://smartcaptcha.cloud.yandex.ru/validate', {
			method: 'POST',
			headers: {'Content-Type': 'application/x-www-form-urlencoded'},
			body: new URLSearchParams({secret, token}),
			signal: AbortSignal.timeout(5000),
			cache: 'no-store',
		});
		const result = (await response.json()) as {status?: string};
		valid = response.ok && result.status === 'ok';
	} catch {
		throw new HttpError(503, 'Проверка защиты формы временно недоступна.');
	}

	if (!valid) throw new HttpError(403, 'Проверка защиты формы не пройдена.');
}
