import {randomUUID} from 'node:crypto';

import {validPhone} from '../shared/phone';
import {isRussianWorkingDay} from '../shared/russian-working-calendar';
import {recordEvent} from './analytics';
import {validateCaptcha} from './captcha';
import type {Job, Lead, LeadInput} from './contracts';
import {getSnapshot} from './diagnostic';
import {HttpError} from './http';
import {transaction} from './store';

const trackingKeys = [
	'first_utm_source',
	'first_utm_medium',
	'first_utm_campaign',
	'first_utm_content',
	'first_utm_term',
	'last_utm_source',
	'last_utm_medium',
	'last_utm_campaign',
	'last_utm_content',
	'last_utm_term',
];
function canonical(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;

	if (value && typeof value === 'object')
		return `{${Object.entries(value)
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
			.join(',')}}`;

	return JSON.stringify(value);
}
const clean = (value: unknown, max = 200) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
export function validateLead(body: Record<string, unknown>): LeadInput {
	if (body.website) throw new HttpError(400, 'Не удалось отправить форму.');

	if (body.type !== 'REPORT' && body.type !== 'MEETING') throw new HttpError(400, 'Неизвестный тип обращения.');
	const email = clean(body.email, 254),
		snapshotId = clean(body.snapshotId),
		idempotencyKey = clean(body.idempotencyKey);

	if (
		!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
		(typeof body.email === 'string' && body.email.trim().length > 254) ||
		body.consent !== true ||
		!/^[\w-]{16,100}$/.test(idempotencyKey) ||
		!/^[\da-f-]{36}$/i.test(snapshotId)
	)
		throw new HttpError(400, 'Проверьте email и согласие на обработку данных.');
	const input: LeadInput = {type: body.type, snapshotId, email, consent: true, idempotencyKey};

	if (input.type === 'MEETING') {
		for (const key of ['name', 'surname', 'company', 'position', 'phone', 'date', 'time'] as const) {
			const value = clean(body[key]);

			if (!value) throw new HttpError(400, 'Заполните все поля встречи.');
			input[key] = value;
		}

		if (!validPhone(input.phone ?? '')) throw new HttpError(400, 'Проверьте телефон.');

		if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date ?? '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time ?? ''))
			throw new HttpError(400, 'Проверьте дату и время.');
		const preferred = Date.parse(`${input.date}T${input.time}:00+03:00`);

		if (
			!Number.isFinite(preferred) ||
			preferred <= Date.now() ||
			preferred > Date.now() + 90 * 86400000 ||
			new Date(preferred).toLocaleDateString('sv-SE', {timeZone: 'Europe/Moscow'}) !== input.date
		)
			throw new HttpError(400, 'Выберите будущее время в пределах 90 дней, по Москве.');

		if (!isRussianWorkingDay(input.date ?? ''))
			throw new HttpError(400, 'Выберите рабочую дату по производственному календарю России.');
	}

	if (body.tracking && typeof body.tracking === 'object' && !Array.isArray(body.tracking)) {
		const raw = body.tracking as Record<string, unknown>;
		input.tracking = Object.fromEntries(
			trackingKeys.filter((key) => clean(raw[key])).map((key) => [key, clean(raw[key])]),
		);
	}

	return input;
}
export function publicStatus(lead: Lead) {
	return {
		requestId: lead.id,
		pdfStatus: lead.pdfStatus,
		emailStatus: lead.emailStatus,
		submissionStatus: lead.submissionStatus,
	};
}
export async function createLead(owner: string, input: LeadInput): Promise<Lead> {
	await getSnapshot(owner, input.snapshotId);

	const saved = await transaction(async (store) => {
		const leads = await store.list<Lead>('request', owner);
		const previous = leads.find((lead) => lead.idempotencyKey === input.idempotencyKey);

		if (previous) {
			const {
				id: _id,
				owner: _owner,
				createdAt: _created,
				consentVersion: _consent,
				pdfStatus: _pdf,
				emailStatus: _email,
				submissionStatus: _submission,
				submissionId: _external,
				...old
			} = previous;

			if (canonical(old) !== canonical(input))
				throw new HttpError(409, 'Ключ повтора относится к другому обращению.');

			return previous;
		}
		const lead: Lead = {
			...input,
			id: randomUUID(),
			owner,
			createdAt: new Date().toISOString(),
			consentVersion: process.env.CONSENT_VERSION ?? 'draft-2027-01',
			pdfStatus: input.type === 'REPORT' ? 'pending' : 'ready',
			emailStatus: input.type === 'REPORT' ? 'pending' : 'blocked',
			submissionStatus: 'pending',
		};
		await store.put('request', lead.id, owner, lead);
		for (const type of (input.type === 'REPORT'
			? ['pdf', 'email', 'submission']
			: ['submission']) as Job['type'][]) {
			const job: Job = {id: randomUUID(), owner, requestId: lead.id, type, status: 'pending', attempts: 0};
			await store.put('job', job.id, owner, job);
		}

		return lead;
	});
	await recordEvent(owner, {event: input.type === 'REPORT' ? 'pdf_request' : 'meeting_request'});

	return saved;
}
export async function getLead(owner: string, id: string): Promise<Lead> {
	return transaction(async (store) => {
		const lead = await store.get<Lead>('request', id);

		if (!lead || lead.owner !== owner) throw new HttpError(404, 'Обращение не найдено.');

		return lead;
	});
}

// Completed intake is replayed without consuming a second single-use CAPTCHA token.
export async function acceptLead(owner: string, raw: Record<string, unknown>): Promise<Lead> {
	const input = validateLead(raw);
	const previous = await transaction(async (store) =>
		(await store.list<Lead>('request', owner)).find((lead) => lead.idempotencyKey === input.idempotencyKey),
	);

	if (previous) return createLead(owner, input);
	await validateCaptcha(raw);

	return createLead(owner, input);
}
