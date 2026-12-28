'use client';

import {useEffect, useId, useRef, useState} from 'react';

import type {FormEvent} from 'react';

import styles from './diagnostic.module.scss';
import MeetingSection from './MeetingSection';
import formStyles from './request-forms.module.scss';

import {apiFetch} from '@/shared/api';
import Captcha from '@/shared/Captcha';
import DatePicker from '@/shared/DatePicker';
import {sitePath} from '@/shared/deployment';
import {downloadPdf} from '@/shared/download';
import {formatPhone, phoneCaret, validPhone} from '@/shared/phone';
import {isRussianWorkingDay} from '@/shared/russian-working-calendar';
import TimePicker from '@/shared/TimePicker';

type Fields = Record<string, string>;
function validateFields(fields: Fields, type: 'REPORT' | 'MEETING') {
	const errors: Fields = {};
	const email = (fields.email || '').trim();

	if (!email)
		errors.email = type === 'REPORT' ? 'Укажите email, на который отправить отчёт.' : 'Укажите email для связи.';
	else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
		errors.email = 'Проверьте email. Например, name@company.ru.';

	if (fields.consent !== 'on') errors.consent = 'Нужно согласие на обработку данных.';

	if (type === 'MEETING') {
		for (const [field, message] of Object.entries({
			name: 'Укажите имя.',
			surname: 'Укажите фамилию.',
			company: 'Укажите компанию.',
			position: 'Укажите должность.',
			phone: 'Укажите телефон.',
			date: 'Выберите дату встречи.',
			time: 'Выберите часы и минуты.',
		})) {
			if (!(fields[field] || '').trim()) errors[field] = message;
		}

		if (fields.phone && !validPhone(fields.phone))
			errors.phone = 'Укажите полный номер. Для России: +7 (999) 123-45-67. Можно указать номер другой страны.';

		if (fields.date) {
			const parsed = new Date(`${fields.date}T12:00:00+03:00`);
			const valid =
				/^\d{4}-\d{2}-\d{2}$/.test(fields.date) &&
				Number.isFinite(parsed.getTime()) &&
				new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Moscow'}).format(parsed) === fields.date;
			const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Moscow'}).format(new Date());
			const lastDay = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Moscow'}).format(
				new Date(Date.now() + 90 * 86400000),
			);

			if (!valid || fields.date < today || fields.date > lastDay)
				errors.date = 'Выберите дату в ближайшие 90 дней.';
			else if (!isRussianWorkingDay(fields.date)) errors.date = 'Выберите рабочую дату по календарю России.';
		}

		if (fields.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.time)) errors.time = 'Выберите часы и минуты.';

		if (fields.date && fields.time && !errors.date && !errors.time) {
			const preferred = Date.parse(`${fields.date}T${fields.time}:00+03:00`);

			if (preferred <= Date.now()) errors.time = 'Это время уже прошло. Выберите будущее время по Москве.';
			else if (preferred > Date.now() + 90 * 86400000)
				errors.time = 'Выберите время в пределах ближайших 90 суток.';
		}
	}

	return errors;
}

type RequestStatus = {requestId: string; pdfStatus: string; emailStatus: string; submissionStatus: string};
type RequestRecord = {key: string; body?: string; status?: RequestStatus};
const requestRecords = new Map<string, RequestRecord>();

function readRequestRecord(storageKey: string): RequestRecord | undefined {
	const cached = requestRecords.get(storageKey);

	if (cached) return cached;
	try {
		const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null') as RequestRecord | null;

		if (!saved || typeof saved.key !== 'string' || !saved.key) return undefined;

		if (saved.body !== undefined) {
			if (typeof saved.body !== 'string') return undefined;
			const fields: unknown = JSON.parse(saved.body);

			if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return undefined;
		}
		requestRecords.set(storageKey, saved);

		return saved;
	} catch {
		return undefined;
	}
}
function writeRequestRecord(storageKey: string, record: RequestRecord): void {
	requestRecords.set(storageKey, record);
	try {
		sessionStorage.setItem(storageKey, JSON.stringify(record));
	} catch {}
}

const labels: Record<string, string> = {
	pending: 'В очереди',
	processing: 'Обрабатывается',
	uncertain: 'Нет подтверждения от сервиса',
	queued: 'В очереди',
	ready: 'Готов',
	sent: 'Передано сервису доставки',
	accepted: 'Принято сервисом',
	delivered: 'Доставлено',
	local: 'Тестовый режим, без отправки',
	simulated: 'Тестовый режим, без отправки',
	blocked: 'Отправка недоступна',
	failed: 'Ошибка обработки',
	unknown: 'Нет подтверждения от сервиса',
	not_required: 'Не требуется',
	not_configured: 'Интеграция не настроена',
	disabled: 'Отключено',
};
export default function RequestForms({
	snapshotId,
	captchaEnabled = false,
	priority,
}: {
	snapshotId: string;
	captchaEnabled?: boolean;
	priority?: string;
}) {
	const [type, setType] = useState<'REPORT' | 'MEETING'>('REPORT');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [status, setStatus] = useState<RequestStatus | null>(null);
	const [date, setDate] = useState('');
	const [time, setTime] = useState('');
	const [email, setEmail] = useState('');
	const [phone, setPhone] = useState('');
	const [fieldErrors, setFieldErrors] = useState<Fields>({});
	const touched = useRef(new Set<string>());
	const form = useRef<HTMLFormElement>(null);
	const fieldId = useId();
	const [captchaToken, setCaptchaToken] = useState('');
	const key = useRef('');
	const pendingBody = useRef('');
	const [pending, setPending] = useState(false);
	const storageKey = `tf-ai-request:${snapshotId}:${type}`;
	const feedbackId = (field: string) => `${fieldId}-${field}-feedback`;
	function values(overrides: Fields = {}) {
		return {...(Object.fromEntries(new FormData(form.current || undefined).entries()) as Fields), ...overrides};
	}
	function review(field: string, value: string, mark = false, overrides: Fields = {}) {
		if (mark) touched.current.add(field);
		const next = validateFields(values({...overrides, [field]: value}), type);
		setFieldErrors(Object.fromEntries(Object.entries(next).filter(([name]) => touched.current.has(name))));
	}
	function feedback(field: string, hint?: string) {
		return fieldErrors[field] || hint ? (
			<p
				aria-live="polite"
				className={fieldErrors[field] ? formStyles.fieldError : formStyles.fieldHint}
				id={feedbackId(field)}
			>
				{fieldErrors[field] || hint}
			</p>
		) : null;
	}
	function phoneChange(input: HTMLInputElement, raw = input.value, caret = input.selectionStart || 0) {
		const next = formatPhone(raw);
		const position = phoneCaret(raw, caret, next);
		setPhone(next);
		review('phone', next);
		requestAnimationFrame(() => {
			if (document.activeElement === input) input.setSelectionRange(position, position);
		});
	}
	useEffect(() => {
		const saved = readRequestRecord(storageKey) || {key: crypto.randomUUID()};
		key.current = saved.key;
		pendingBody.current = saved.body || '';
		setPending(!!saved.body);
		setStatus(saved.status || null);

		if (saved.body) {
			const fields = JSON.parse(saved.body) as {email?: string; date?: string; time?: string; phone?: string};
			setEmail(fields.email || '');
			setDate(fields.date || '');
			setTime(fields.time || '');
			setPhone(fields.phone || '');
		}
		writeRequestRecord(storageKey, saved);
	}, [storageKey]);
	useEffect(() => {
		if (
			!status?.requestId ||
			![status.pdfStatus, status.emailStatus, status.submissionStatus].some((value) =>
				['pending', 'processing'].includes(value),
			)
		)
			return;
		let active = true;
		const id = setInterval(() => {
			void apiFetch(`/api/requests?id=${encodeURIComponent(status.requestId)}`)
				.then((r) => {
					if (r.status === 401) {
						clearInterval(id);
						throw new Error('Срок доступа истёк.');
					}

					return r.json();
				})
				.then((value: RequestStatus) => {
					if (value.requestId) {
						const record = readRequestRecord(storageKey);

						if (record) writeRequestRecord(storageKey, {...record, status: value});

						if (active) setStatus(value);
					}
				})
				.catch(() => {});
		}, 3000);

		return () => {
			active = false;
			clearInterval(id);
		};
	}, [status, storageKey]);
	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError('');
		const data = new FormData(event.currentTarget);

		if (!pendingBody.current) {
			const errors = validateFields(Object.fromEntries(data.entries()) as Fields, type);
			touched.current = new Set([
				'date',
				'time',
				'name',
				'surname',
				'company',
				'position',
				'phone',
				'email',
				'consent',
			]);
			setFieldErrors(errors);

			if (Object.keys(errors).length) {
				const first = [
					'date',
					'time',
					'name',
					'surname',
					'company',
					'position',
					'phone',
					'email',
					'consent',
				].find((field) => errors[field]);
				requestAnimationFrame(() => {
					const control =
						first === 'date'
							? form.current?.querySelector<HTMLElement>('[aria-haspopup="dialog"]')
							: first === 'time'
								? form.current?.querySelector<HTMLElement>(
										'[role="combobox"][aria-required="true"]:not([aria-haspopup="dialog"])',
									)
								: form.current?.querySelector<HTMLElement>(`[name="${first}"]`);
					control?.focus();
				});

				return;
			}
		}
		setBusy(true);
		const fields = Object.fromEntries(
			['email', 'name', 'surname', 'company', 'position', 'phone', 'date', 'time', 'website'].flatMap((field) => {
				const value = data.get(field);

				return typeof value === 'string' ? [[field, value]] : [];
			}),
		);
		try {
			let tracking: Record<string, string> = {};
			try {
				const stored: unknown = JSON.parse(sessionStorage.getItem('tf-ai-tracking') || '{}');

				if (
					stored &&
					typeof stored === 'object' &&
					!Array.isArray(stored) &&
					Object.values(stored).every((value) => typeof value === 'string')
				)
					tracking = stored as Record<string, string>;
			} catch {}
			const serialized =
				pendingBody.current ||
				JSON.stringify({
					...fields,
					type,
					snapshotId,
					consent: data.get('consent') === 'on',
					idempotencyKey: key.current,
					tracking,
				});
			pendingBody.current = serialized;
			setPending(true);
			writeRequestRecord(storageKey, {key: key.current, body: serialized});
			const response = await apiFetch('/api/requests', {
				method: 'POST',
				headers: {'Content-Type': 'application/json'},
				body: JSON.stringify({...(JSON.parse(serialized) as Record<string, unknown>), captchaToken}),
			});

			if (response.status >= 400 && response.status < 500 && response.status !== 409 && response.status !== 429) {
				pendingBody.current = '';
				setPending(false);
				writeRequestRecord(storageKey, {key: key.current});
			}
			const value = (await response.json()) as RequestStatus & {error?: string};

			if (!response.ok)
				throw new Error(value.error || 'Не удалось принять запрос. Проверьте поля и попробуйте снова.');
			setStatus(value);
			writeRequestRecord(storageKey, {key: key.current, body: serialized, status: value});
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Сетевая ошибка. Форма сохранена, можно повторить.');
		} finally {
			setBusy(false);
		}
	}
	const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Moscow'}).format(new Date());
	const lastDay = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Moscow'}).format(
		new Date(Date.now() + 90 * 86400000),
	);

	const contactReady = type === 'REPORT' || !!(date && time);
	const requestForm = (
		<form
			className={formStyles.form}
			noValidate
			ref={form}
			onSubmit={(event) => void submit(event)}
		>
			<p>
				{type === 'REPORT'
					? 'Пришлём PDF на почту. Если он нужен прямо сейчас, скачайте его кнопкой выше.'
					: 'Укажите дату и время по Москве, когда вам удобно. Ассистент свяжется, чтобы согласовать встречу.'}
			</p>
			<fieldset
				className={styles.fields}
				disabled={busy || pending || !!status}
			>
				{type === 'MEETING' && (
					<>
						<div className={formStyles.field}>
							<DatePicker
								describedBy={feedbackId('date')}
								disabled={busy || pending || !!status}
								invalid={!!fieldErrors.date}
								isDateDisabled={(value) => !isRussianWorkingDay(value)}
								label="Предпочтительная дата (МСК)"
								max={lastDay}
								min={today}
								value={date}
								onBlur={() => review('date', date, true)}
								onChange={(value) => {
									setDate(value);
									setTime('');
									review('date', value, false, {time: ''});
								}}
							/>
							{feedback('date', 'Можно выбрать рабочую дату в ближайшие 90 дней, по календарю России.')}
						</div>
						<div className={formStyles.field}>
							<TimePicker
								describedBy={feedbackId('time')}
								disabled={busy || pending || !!status}
								invalid={!!fieldErrors.time}
								key={date}
								label="Предпочтительное время (МСК)"
								value={time}
								onBlur={() => review('time', time, true)}
								onChange={(value) => {
									setTime(value);
									review('time', value);
								}}
							/>
							{feedback('time', 'Укажите удобное время. Встречу подтвердим отдельно.')}
						</div>
						<h3 hidden={!contactReady}>Как с вами связаться?</h3>
						{[
							['name', 'Имя'],
							['surname', 'Фамилия'],
							['company', 'Компания'],
							['position', 'Должность'],
							['phone', 'Телефон'],
						].map(([name, label]) => (
							<label
								hidden={!contactReady}
								key={name}
							>
								{label}
								<input
									aria-describedby={
										fieldErrors[name || ''] || name === 'phone' ? feedbackId(name || '') : undefined
									}
									aria-invalid={!!fieldErrors[name || ''] || undefined}
									aria-label={label}
									autoComplete={
										name === 'phone'
											? 'tel'
											: name === 'name'
												? 'given-name'
												: name === 'surname'
													? 'family-name'
													: name === 'company'
														? 'organization'
														: 'organization-title'
									}
									inputMode={name === 'phone' ? 'tel' : undefined}
									maxLength={150}
									name={name}
									required
									type={name === 'phone' ? 'tel' : 'text'}
									value={name === 'phone' ? phone : undefined}
									onBlur={(event) => review(name || '', event.target.value, true)}
									onChange={(event) =>
										name === 'phone'
											? phoneChange(event.currentTarget)
											: review(name || '', event.target.value)
									}
									onKeyDown={(event) => {
										if (
											name !== 'phone' ||
											!phone.startsWith('+7') ||
											!['Backspace', 'Delete'].includes(event.key)
										)
											return;
										const input = event.currentTarget;

										if (input.selectionStart !== input.selectionEnd) return;
										const direction = event.key === 'Backspace' ? -1 : 1;
										let index = (input.selectionStart || 0) + (direction === -1 ? -1 : 0);
										while (index >= 0 && index < phone.length && !/\d/.test(phone[index] || ''))
											index += direction;

										if (index < 0 || index >= phone.length) return;
										event.preventDefault();
										phoneChange(input, phone.slice(0, index) + phone.slice(index + 1), index);
									}}
								/>
								{feedback(
									name || '',
									name === 'phone'
										? 'Например, +7 (999) 123-45-67. Можно указать номер другой страны.'
										: undefined,
								)}
							</label>
						))}
					</>
				)}
				<label hidden={!contactReady}>
					Email
					<input
						aria-describedby={fieldErrors.email ? feedbackId('email') : undefined}
						aria-invalid={!!fieldErrors.email || undefined}
						aria-label="Email"
						autoComplete="email"
						maxLength={254}
						name="email"
						required
						type="email"
						value={email}
						onBlur={(event) => {
							const value = event.target.value.trim();
							setEmail(value);
							review('email', value, true);
						}}
						onChange={(event) => {
							setEmail(event.target.value);
							review('email', event.target.value);
						}}
					/>
					{feedback('email')}
				</label>
				<label
					aria-hidden="true"
					className={styles.honeypot}
				>
					Website
					<input
						autoComplete="off"
						name="website"
						tabIndex={-1}
					/>
				</label>
				<div
					className={formStyles.consentField}
					hidden={!contactReady}
				>
					<label className={styles.consent}>
						<input
							aria-describedby={fieldErrors.consent ? feedbackId('consent') : undefined}
							aria-invalid={!!fieldErrors.consent || undefined}
							name="consent"
							required
							type="checkbox"
							onBlur={(event) => review('consent', event.target.checked ? 'on' : '', true)}
							onChange={(event) => review('consent', event.target.checked ? 'on' : '')}
						/>
						<span>
							Согласен на обработку персональных данных для{' '}
							{type === 'REPORT' ? 'получения отчёта' : 'согласования встречи'}.{' '}
							<a
								href={sitePath('/privacy')}
								rel="noreferrer"
								target="_blank"
							>
								Условия обработки
							</a>
						</span>
					</label>
					{feedback('consent')}
				</div>
			</fieldset>
			{captchaEnabled && contactReady && (
				<Captcha
					key={type}
					onToken={setCaptchaToken}
				/>
			)}
			<button
				className="button"
				disabled={busy || !!status || (captchaEnabled && !captchaToken && !pending)}
				hidden={!contactReady}
			>
				{busy
					? 'Принимаем запрос…'
					: pending && !status
						? 'Повторить отправку'
						: type === 'REPORT'
							? 'Получить PDF на почту →'
							: 'Договориться о встрече →'}
			</button>
			{error && (
				<p
					className={styles.error}
					role="alert"
				>
					{error}
				</p>
			)}
		</form>
	);

	return (
		<section
			className={styles.forms}
			data-reveal
		>
			<h2 className={styles.heading}>
				Отчёт на почту
				<br />
				или встреча с экспертом
			</h2>
			<div className={styles.formTabs}>
				<button
					aria-pressed={type === 'REPORT'}
					className={`button ${type === 'REPORT' ? '' : 'secondary'}`}
					disabled={busy}
					onClick={() => {
						setType('REPORT');
						setStatus(null);
						setError('');
						setFieldErrors({});
						touched.current.clear();
					}}
				>
					PDF на почту
				</button>
				<button
					aria-pressed={type === 'MEETING'}
					className={`button ${type === 'MEETING' ? '' : 'secondary'}`}
					disabled={busy}
					onClick={() => {
						setType('MEETING');
						setStatus(null);
						setError('');
						setFieldErrors({});
						touched.current.clear();
					}}
				>
					Встреча с экспертом
				</button>
			</div>
			{type === 'MEETING' ? (
				<MeetingSection
					date={date}
					disabled={busy || pending || !!status}
					priority={priority}
					time={time}
					onDateChange={(value) => {
						setDate(value);
						setTime('');
						review('date', value, false, {time: ''});
					}}
					onTimeChange={(value) => {
						setTime(value);
						review('time', value);
					}}
				>
					{requestForm}
				</MeetingSection>
			) : (
				requestForm
			)}
			{status && (
				<div
					className={styles.status}
					role="status"
				>
					<h3>Запрос принят</h3>
					{type === 'MEETING' && (
						<p>
							Предпочтительное время: {date} в {time} (МСК).{' '}
							{status.submissionStatus === 'sent'
								? 'Ассистент свяжется с вами, чтобы согласовать встречу с Иваном.'
								: 'Запрос сохранён. Выбранное время ещё нужно согласовать.'}
						</p>
					)}
					{type === 'REPORT' && (
						<>
							<p>PDF: {labels[status.pdfStatus] || status.pdfStatus}</p>
							<p>Письмо: {labels[status.emailStatus] || status.emailStatus}</p>
						</>
					)}
					<p>Передача обращения: {labels[status.submissionStatus] || status.submissionStatus}</p>
					{type === 'REPORT' && (
						<button
							className="button secondary"
							onClick={() =>
								void downloadPdf(snapshotId).catch(() => setError('Не удалось скачать PDF.'))
							}
						>
							Скачать PDF
						</button>
					)}
				</div>
			)}
		</section>
	);
}
