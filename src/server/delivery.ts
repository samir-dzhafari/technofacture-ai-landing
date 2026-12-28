import type {Lead, Snapshot} from './contracts';

const messageLimit = 250;

function submissionMessage(lead: Lead, snapshot: Snapshot): string {
	const required = [
		'Источник: лендинг «ИИ без иллюзий»',
		`Тип: ${lead.type}`,
		`Анкета: ${snapshot.id}; ${snapshot.result.rule_version}`,
		...(lead.type === 'MEETING' ? [`МСК: ${lead.date} ${lead.time}`] : []),
	].join('\n');
	const context = [
		...(lead.type === 'MEETING'
			? [
					['Компания: ', lead.company || '—'],
					['Должность: ', lead.position || '—'],
				]
			: []),
		['Профиль: ', snapshot.result.profile.name],
		['Сегмент: ', `${snapshot.answers.company.industry}/${snapshot.answers.company.size}`],
	].map(([label, value]) => ({
		label: label || '',
		characters: Array.from((value || '').replace(/\s+/g, ' ').trim()),
	}));
	const budget =
		messageLimit -
		Array.from(required).length -
		context.reduce((sum, item) => sum + Array.from(item.label).length + 1, 0);

	if (budget < context.length) throw new Error('Submission correlation fields exceed the message budget');
	const lengths = context.map(() => 0);
	let remaining = budget;

	// Share the available codepoint budget without sacrificing the source, version or selected time.
	while (remaining > 0) {
		let allocated = false;
		for (const [index, item] of context.entries()) {
			if (remaining === 0) break;

			if ((lengths[index] || 0) < item.characters.length) {
				lengths[index] = (lengths[index] || 0) + 1;
				remaining--;
				allocated = true;
			}
		}

		if (!allocated) break;
	}

	return [
		required,
		...context.map((item, index) => {
			const limit = lengths[index] || 0;
			const value =
				item.characters.length > limit
					? `${item.characters.slice(0, limit - 1).join('')}…`
					: item.characters.join('');

			return `${item.label}${value}`;
		}),
	].join('\n');
}

export function submissionsBody(lead: Lead, snapshot: Snapshot): FormData {
	const publicUrl = process.env.PUBLIC_URL;

	if (!publicUrl) throw new Error('Public URL is required');
	const origin = new URL(publicUrl);
	const localPreview =
		process.env.NODE_ENV !== 'production' &&
		origin.protocol === 'http:' &&
		['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);

	if ((origin.protocol !== 'https:' && !localPreview) || origin.username || origin.password)
		throw new Error('A secure public URL is required');
	const form = new FormData();
	const message = submissionMessage(lead, snapshot);
	form.set('request_type', lead.type);
	form.set('submission_id', lead.id);
	form.set('page_url', new URL('/', publicUrl).href);
	form.set('message', message);
	form.set('email', lead.email);
	form.set('personal_data_consent', 'true');
	form.set('consent_version', lead.consentVersion);

	if (lead.type === 'MEETING') {
		form.set('name', `${lead.name} ${lead.surname}`);
		form.set('phone', lead.phone ?? '');
	}
	for (const [key, value] of Object.entries(lead.tracking ?? {})) form.set(key, value);

	return form;
}
export async function deliverSubmission(
	lead: Lead,
	snapshot: Snapshot,
): Promise<{status: Lead['submissionStatus']; submissionId?: string}> {
	if (process.env.DELIVERY_MODE !== 'live') return {status: 'simulated'};

	if (
		!process.env.SUBMISSIONS_API_URL ||
		!process.env.CONSENT_VERSION ||
		(lead.type === 'REPORT' && process.env.SUBMISSIONS_REPORT_EMAIL_ONLY !== 'true')
	)
		return {status: 'blocked'};
	const base = process.env.SUBMISSIONS_API_URL.replace(/\/$/, '');

	if (!base.startsWith('https://')) return {status: 'blocked'};
	let body: FormData;
	try {
		body = submissionsBody(lead, snapshot);
	} catch {
		return {status: 'blocked'};
	}
	try {
		const response = await fetch(`${base}/api/v1/submissions`, {
			method: 'POST',
			body,
			signal: AbortSignal.timeout(20000),
			cache: 'no-store',
		});
		let parsed: unknown;
		try {
			parsed = await response.json();
		} catch {
			parsed = null;
		}
		const value = parsed as {submission_id?: unknown} | null;
		const submissionId = typeof value?.submission_id === 'string' ? value.submission_id.trim() : '';
		const correlation = submissionId ? {submissionId} : {};

		if (response.ok && submissionId) return {status: 'sent', ...correlation};

		// An upstream ID is a correlation reference, not proof that CRM processing succeeded.
		return {
			status: response.status >= 400 && response.status < 500 ? 'failed' : 'uncertain',
			...correlation,
		};
	} catch {
		return {status: 'uncertain'};
	}
}
export async function deliverEmail(lead: Lead, pdf: Buffer): Promise<Lead['emailStatus']> {
	if (process.env.DELIVERY_MODE !== 'live') return 'simulated';

	const base = process.env.SUBMISSIONS_API_URL?.replace(/\/$/, '');
	const token = process.env.REPORT_EMAIL_API_TOKEN?.trim();

	if (
		!base ||
		!token ||
		!/^[!-~]{32,}$/.test(token) ||
		!process.env.CONSENT_VERSION ||
		!lead.consentVersion ||
		lead.type !== 'REPORT' ||
		pdf.length > 5 * 1024 * 1024 ||
		pdf.subarray(0, 5).toString() !== '%PDF-'
	)
		return 'blocked';

	let endpoint: URL;
	try {
		endpoint = new URL(base + '/api/v1/report-emails');

		if (
			endpoint.protocol !== 'https:' ||
			endpoint.username ||
			endpoint.password ||
			endpoint.search ||
			endpoint.hash
		)
			return 'blocked';
	} catch {
		return 'blocked';
	}

	const body = new FormData();
	body.set('submission_id', lead.id);
	body.set('email', lead.email);
	body.set('personal_data_consent', 'true');
	body.set('consent_version', lead.consentVersion);
	body.set('file', new Blob([new Uint8Array(pdf)], {type: 'application/pdf'}), 'ai-diagnostic.pdf');

	try {
		const response = await fetch(endpoint, {
			method: 'POST',
			headers: {Authorization: 'Bearer ' + token},
			body,
			signal: AbortSignal.timeout(20000),
			cache: 'no-store',
		});
		let value: {status?: unknown; submission_id?: unknown; code?: unknown} | null = null;
		try {
			value = (await response.json()) as {status?: unknown; submission_id?: unknown; code?: unknown} | null;
		} catch {
			// A lost acknowledgement must not cause another email to be sent automatically.
		}

		if (response.ok && value?.status === 'success' && value.submission_id === lead.id) return 'sent';

		if (
			response.status === 401 ||
			response.status === 403 ||
			(response.status === 503 && value?.code === 'email_unavailable')
		)
			return 'blocked';

		return response.status >= 400 && response.status < 500 ? 'failed' : 'uncertain';
	} catch {
		return 'uncertain';
	}
}
