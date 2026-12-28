'use client';

import {useEffect, useId, useRef, useState} from 'react';

import type {CSSProperties, KeyboardEvent} from 'react';

import styles from './date-picker.module.scss';

const iso = (date: Date) => date.toISOString().slice(0, 10);
const dateOf = (value: string) => new Date(`${value}T12:00:00Z`);
const monthOf = (value: string) => `${value.slice(0, 7)}-01`;
const readable = (value: string) =>
	new Intl.DateTimeFormat('ru-RU', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(
		dateOf(value),
	);
const dayLabel = (value: string) =>
	new Intl.DateTimeFormat('ru-RU', {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	}).format(dateOf(value));
const shiftDay = (value: string, delta: number) => {
	const date = dateOf(value);
	date.setUTCDate(date.getUTCDate() + delta);

	return iso(date);
};
function shiftMonth(value: string, delta: number) {
	const date = dateOf(value);
	const day = date.getUTCDate();
	date.setUTCDate(1);
	date.setUTCMonth(date.getUTCMonth() + delta);
	const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
	date.setUTCDate(Math.min(day, last));

	return iso(date);
}

export type FieldProps = {
	label: string;
	value: string;
	onChange: (value: string) => void;
	disabled?: boolean;
	invalid?: boolean;
	describedBy?: string;
	onBlur?: () => void;
};
type DatePickerProps = FieldProps & {min: string; max: string; isDateDisabled?: (date: string) => boolean};

export default function DatePicker({
	label,
	value,
	min,
	max,
	onChange,
	disabled,
	invalid,
	describedBy,
	onBlur,
	isDateDisabled,
}: DatePickerProps) {
	const id = useId();
	const root = useRef<HTMLDivElement>(null);
	const trigger = useRef<HTMLButtonElement>(null);
	const dayButtons = useRef<Record<string, HTMLButtonElement | null>>({});
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(value || min);
	const [month, setMonth] = useState(monthOf(value || min));
	const [position, setPosition] = useState<CSSProperties>({});
	const [above, setAbove] = useState(false);
	const clamp = (date: string) => (date < min ? min : date > max ? max : date);
	const allowed = (date: string) => date >= min && date <= max && !isDateDisabled?.(date);
	function nearest(date: string, direction = 1): string | null {
		const start = clamp(date);
		for (const step of [direction, -direction]) {
			for (let candidate = start; candidate >= min && candidate <= max; candidate = shiftDay(candidate, step)) {
				if (allowed(candidate)) return candidate;
			}
		}

		return null;
	}
	const firstAvailable = nearest(min);
	function show() {
		if (disabled || !firstAvailable) return;
		trigger.current?.scrollIntoView({block: 'nearest', behavior: 'instant'});
		const current = nearest(value || min) || firstAvailable;
		setActive(current);
		setMonth(monthOf(current));
		const rect = trigger.current?.getBoundingClientRect();

		if (rect) {
			const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom || 0;
			const upSpace = Math.max(0, rect.top - Math.max(16, headerBottom + 8));
			const downSpace = window.innerHeight - rect.bottom - 16;
			const upward = downSpace < 350 && upSpace > downSpace;
			const width = Math.min(320, window.innerWidth - 32);
			setAbove(upward);
			setPosition({
				width,
				left: Math.max(16, Math.min(rect.left, window.innerWidth - width - 16)),
				...(upward ? {bottom: window.innerHeight - rect.top + 6} : {top: rect.bottom + 6}),
				maxHeight: Math.max(160, (upward ? upSpace : downSpace) - 6),
			});
		}
		setOpen(true);
	}
	function dismiss(focus = false) {
		setOpen(false);

		if (focus) trigger.current?.focus();
	}
	function navigate(next: string, direction = 1) {
		const date = nearest(next, direction);

		if (!date) return;
		setActive(date);
		setMonth(monthOf(date));
	}
	function keyboard(event: KeyboardEvent<HTMLTableElement>) {
		let next = active;
		const weekday = (dateOf(active).getUTCDay() + 6) % 7;

		if (event.key === 'ArrowLeft') next = shiftDay(active, -1);
		else if (event.key === 'ArrowRight') next = shiftDay(active, 1);
		else if (event.key === 'ArrowUp') next = shiftDay(active, -7);
		else if (event.key === 'ArrowDown') next = shiftDay(active, 7);
		else if (event.key === 'Home') next = shiftDay(active, -weekday);
		else if (event.key === 'End') next = shiftDay(active, 6 - weekday);
		else if (event.key === 'PageUp') next = shiftMonth(active, event.shiftKey ? -12 : -1);
		else if (event.key === 'PageDown') next = shiftMonth(active, event.shiftKey ? 12 : 1);
		else return;
		event.preventDefault();
		navigate(next, next < active ? -1 : 1);
	}
	useEffect(() => {
		if (open) dayButtons.current[active]?.focus({preventScroll: true});
	}, [active, open]);
	useEffect(() => {
		if (!open) return;
		const anchorTop = trigger.current?.getBoundingClientRect().top;
		const viewport = {width: window.innerWidth, height: window.innerHeight};
		function outside(event: PointerEvent) {
			if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
		}
		const close = () => {
			if (
				Math.abs((trigger.current?.getBoundingClientRect().top ?? 0) - (anchorTop ?? 0)) < 1 &&
				window.innerWidth === viewport.width &&
				window.innerHeight === viewport.height
			)
				return;
			setOpen(false);
			trigger.current?.focus({preventScroll: true});
		};
		document.addEventListener('pointerdown', outside);
		window.addEventListener('resize', close);
		window.addEventListener('scroll', close, {passive: true});

		return () => {
			document.removeEventListener('pointerdown', outside);
			window.removeEventListener('resize', close);
			window.removeEventListener('scroll', close);
		};
	}, [open]);
	const start = dateOf(month);
	const offset = (start.getUTCDay() + 6) % 7;
	const days = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate();
	const cells = Array.from({length: Math.ceil((offset + days) / 7) * 7}, (_, index) =>
		index >= offset && index < offset + days ? shiftDay(month, index - offset) : null,
	);

	return (
		<div
			className={styles.root}
			ref={root}
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) {
					dismiss();
					onBlur?.();
				}
			}}
			onKeyDown={(event) => {
				if (event.key === 'Escape' && open) {
					event.preventDefault();
					event.stopPropagation();
					dismiss(true);
				}
			}}
		>
			<label
				className={styles.label}
				htmlFor={`${id}-trigger`}
				id={`${id}-label`}
			>
				{label}
			</label>
			<input
				disabled={disabled}
				name="date"
				type="hidden"
				value={value}
			/>
			<button
				aria-controls={open ? `${id}-calendar` : undefined}
				aria-describedby={describedBy}
				aria-expanded={open}
				aria-haspopup="dialog"
				aria-invalid={invalid || undefined}
				aria-labelledby={`${id}-label`}
				aria-required="true"
				className={`${styles.trigger} ${open ? styles.open : ''}`}
				disabled={disabled || !firstAvailable}
				id={`${id}-trigger`}
				ref={trigger}
				role="combobox"
				type="button"
				onClick={() => (open ? dismiss() : show())}
				onKeyDown={(event) => {
					if (event.key === 'ArrowDown') {
						event.preventDefault();
						show();
					}
				}}
			>
				<span className={value ? undefined : styles.placeholder}>
					{value ? readable(value) : 'Выберите дату'}
				</span>
				<svg
					aria-hidden="true"
					fill="none"
					height="20"
					viewBox="0 0 24 24"
					width="20"
				>
					<path
						d="M7 3v4m10-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Z"
						stroke="currentColor"
						strokeWidth="1.5"
					/>
				</svg>
			</button>
			{open && (
				<div
					aria-labelledby={`${id}-month`}
					aria-modal="false"
					className={`${styles.calendar} ${above ? styles.above : ''}`}
					id={`${id}-calendar`}
					role="dialog"
					style={position}
				>
					<div className={styles.monthNavigation}>
						<button
							aria-label="Предыдущий месяц"
							disabled={month <= monthOf(min)}
							type="button"
							onClick={() => navigate(shiftMonth(active, -1), -1)}
						>
							<span aria-hidden="true">‹</span>
						</button>
						<span
							aria-live="polite"
							id={`${id}-month`}
						>
							{new Intl.DateTimeFormat('ru-RU', {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(
								start,
							)}
						</span>
						<button
							aria-label="Следующий месяц"
							disabled={month >= monthOf(max)}
							type="button"
							onClick={() => navigate(shiftMonth(active, 1))}
						>
							<span aria-hidden="true">›</span>
						</button>
					</div>
					<table
						aria-labelledby={`${id}-month`}
						role="grid"
						onKeyDown={keyboard}
					>
						<thead>
							<tr>
								{['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => (
									<th
										key={day}
										scope="col"
									>
										{day}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{Array.from({length: cells.length / 7}, (_, week) => (
								<tr key={week}>
									{cells.slice(week * 7, week * 7 + 7).map((day, column) => (
										<td
											aria-selected={!!day && day === value}
											key={column}
											role="gridcell"
										>
											{day && (
												<button
													aria-current={day === min ? 'date' : undefined}
													aria-label={dayLabel(day)}
													className={day === value ? styles.selectedDay : undefined}
													disabled={!allowed(day)}
													ref={(element) => {
														dayButtons.current[day] = element;
													}}
													tabIndex={day === active ? 0 : -1}
													type="button"
													onClick={() => {
														onChange(day);
														dismiss(true);
													}}
												>
													{dateOf(day).getUTCDate()}
												</button>
											)}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
					<p className={styles.calendarHint}>Дата и время по Москве</p>
				</div>
			)}
		</div>
	);
}
