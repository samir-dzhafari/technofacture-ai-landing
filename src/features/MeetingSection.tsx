'use client';

import {useEffect, useId, useState} from 'react';

import type {ReactNode} from 'react';

import styles from './meeting-section.module.scss';
import formStyles from './request-forms.module.scss';

import {isStaticPreview, sitePath} from '@/shared/deployment';
import {validPhone} from '@/shared/phone';
import PhoneInput from '@/shared/PhoneInput';
import {nextRussianWorkingDates} from '@/shared/russian-working-calendar';

const times = ['10:00', '11:30', '14:00', '15:30', '17:00'];
const zone = 'Europe/Moscow';
const weekdayFormat = new Intl.DateTimeFormat('ru-RU', {weekday: 'short', timeZone: zone});
const monthFormat = new Intl.DateTimeFormat('ru-RU', {month: 'short', timeZone: zone});

export default function MeetingSection({
	priority,
	date,
	time,
	disabled = false,
	onDateChange,
	onTimeChange,
	children,
}: {
	priority?: string;
	date?: string;
	time?: string;
	disabled?: boolean;
	onDateChange?: (date: string) => void;
	onTimeChange?: (time: string) => void;
	children?: ReactNode;
}) {
	const [now, setNow] = useState(0);
	const [demoDate, setDemoDate] = useState('');
	const [demoTime, setDemoTime] = useState('');
	const [phone, setPhone] = useState('');
	const [email, setEmail] = useState('');
	const [phoneTouched, setPhoneTouched] = useState(false);
	const [emailTouched, setEmailTouched] = useState(false);
	const fieldId = useId();
	const phoneError = !phone.trim() ? 'Укажите телефон.' : validPhone(phone) ? '' : 'Укажите полный номер телефона.';
	const emailError = !email.trim()
		? 'Укажите email для связи.'
		: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && email.length <= 254
			? ''
			: 'Проверьте email. Например, name@company.ru.';
	const selectedDate = date ?? demoDate;
	const selectedTime = time ?? demoTime;
	useEffect(() => {
		if (isStaticPreview) return;

		setNow(Date.now());
		const timer = setInterval(() => setNow(Date.now()), 60000);

		return () => clearInterval(timer);
	}, []);
	const dates = now
		? nextRussianWorkingDates(now).map((value) => ({value, date: new Date(`${value}T12:00:00+03:00`)}))
		: [];
	function changeDate(value: string) {
		setDemoDate(value);
		setDemoTime('');
		onDateChange?.(value);
	}
	function changeTime(value: string) {
		setDemoTime(value);
		onTimeChange?.(value);
	}

	if (isStaticPreview)
		return (
			<section
				className={styles.section}
				id="meeting"
			>
				<h2>Обсуждение с экспертом</h2>
				<p className={styles.intro}>
					В статическом превью запись на встречу и отправка контактов недоступны. Вы просматриваете пример
					отчёта с демонстрационными данными.
				</p>
			</section>
		);

	return (
		<section
			className={styles.section}
			id="meeting"
		>
			<h2>Хотите сверить выводы с экспертом?</h2>
			<p className={styles.intro}>
				Диагностика показывает общую картину, но не учитывает все нюансы вашей компании. Можно обсудить
				результат с Иваном и вместе понять, с чего начать. По вашим ответам имеет смысл поговорить{' '}
				{priority ? (
					<>
						про направление: <strong>{priority}</strong>
					</>
				) : (
					'о следующих шагах внедрения ИИ'
				)}
				.
			</p>
			<div className={styles.grid}>
				<aside className={styles.expert}>
					<img
						alt="Демонстрационное фото эксперта"
						className={styles.photo}
						decoding="async"
						height="520"
						loading="lazy"
						src={sitePath('/images/expert-demo.jpg')}
						width="598"
					/>
					<h3 className={styles.name}>Иван Иванов</h3>
					<p className={styles.position}>Архитектор компании «Технофактура»</p>
					<p className={styles.note}>Условный персонаж и демонстрационное фото для прототипа</p>
					<div className={styles.agenda}>
						<strong>Что можно обсудить</strong>
						<ul>
							<li>Что означает ваш AI-архетип</li>
							<li>Какие гипотезы стоит проверить</li>
							<li>Как понять, что изменения дают эффект</li>
						</ul>
					</div>
				</aside>
				<div className={styles.booking}>
					<h3>Когда вам удобно поговорить?</h3>
					<p className={styles.description}>
						Выберите дату и время по Москве. Ассистент свяжется с вами, чтобы договориться о встрече.
					</p>
					<fieldset
						aria-label="Предпочтительная дата встречи"
						className={styles.dates}
						disabled={disabled}
					>
						{dates.map((item) => (
							<button
								aria-pressed={selectedDate === item.value}
								className={styles.option}
								key={item.value}
								type="button"
								onClick={() => changeDate(item.value)}
							>
								<span>{weekdayFormat.format(item.date)}</span>
								<b>{item.date.getUTCDate()}</b>
								<span>{monthFormat.format(item.date)}</span>
							</button>
						))}
					</fieldset>
					{!!now && dates.length === 0 && <p role="status">Нет доступных рабочих дат. Попробуйте позже.</p>}
					<fieldset
						aria-label="Предпочтительное время встречи"
						className={styles.times}
						disabled={disabled || !selectedDate}
					>
						{times
							.filter((value) => !selectedDate || Date.parse(`${selectedDate}T${value}:00+03:00`) > now)
							.map((value) => (
								<button
									aria-pressed={selectedTime === value}
									className={styles.option}
									key={value}
									type="button"
									onClick={() => changeTime(value)}
								>
									{value}
								</button>
							))}
					</fieldset>
					<p className={styles.note}>Это предпочтительное время, а не бронь. Встречу подтвердит ассистент.</p>
					<p
						className="srOnly"
						role="status"
					>
						{selectedDate && selectedTime ? 'Дата и время выбраны. Ниже появились поля для связи.' : ''}
					</p>
					{children || (
						<div
							className={styles.contacts}
							hidden={!selectedDate || !selectedTime}
						>
							<h3>Как с вами связаться?</h3>
							<div className={styles.demoFields}>
								{[
									['Имя', 'given-name'],
									['Фамилия', 'family-name'],
									['Компания', 'organization'],
									['Должность', 'organization-title'],
								].map(([label, autocomplete]) => (
									<label key={label}>
										{label}
										<input
											autoComplete={autocomplete}
											type="text"
										/>
									</label>
								))}
								<label>
									Телефон
									<PhoneInput
										aria-describedby={
											phoneTouched && phoneError ? `${fieldId}-phone-error` : undefined
										}
										aria-invalid={(phoneTouched && !!phoneError) || undefined}
										aria-label="Телефон"
										autoComplete="tel"
										maxLength={150}
										placeholder="+7 (999) 123-45-67"
										value={phone}
										onBlur={() => setPhoneTouched(true)}
										onValueChange={setPhone}
									/>
									{phoneTouched && phoneError && (
										<p
											className={formStyles.fieldError}
											id={`${fieldId}-phone-error`}
											role="status"
										>
											{phoneError}
										</p>
									)}
								</label>
								<label>
									Email
									<input
										aria-describedby={
											emailTouched && emailError ? `${fieldId}-email-error` : undefined
										}
										aria-invalid={(emailTouched && !!emailError) || undefined}
										aria-label="Email"
										autoCapitalize="none"
										autoComplete="email"
										inputMode="email"
										maxLength={254}
										placeholder="name@company.ru"
										spellCheck={false}
										type="email"
										value={email}
										onBlur={() => {
											setEmail(email.trim());
											setEmailTouched(true);
										}}
										onChange={(event) => setEmail(event.target.value)}
									/>
									{emailTouched && emailError && (
										<p
											className={formStyles.fieldError}
											id={`${fieldId}-email-error`}
											role="status"
										>
											{emailError}
										</p>
									)}
								</label>
							</div>
							<p className={styles.demoMessage}>
								Это демонстрация: заявка не отправляется.{' '}
								<a href={sitePath('/diagnostic')}>Пройдите диагностику</a>, чтобы обсудить свой
								результат с экспертом.
							</p>
						</div>
					)}
				</div>
			</div>
		</section>
	);
}
