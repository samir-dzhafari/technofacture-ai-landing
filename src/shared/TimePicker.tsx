'use client';

import {useEffect, useId, useState} from 'react';

import styles from './date-picker.module.scss';

import type {FieldProps} from '@/shared/DatePicker';
import Select from '@/shared/Select';

const hours = Array.from({length: 24}, (_, index) => ({
	id: String(index).padStart(2, '0'),
	label: String(index).padStart(2, '0'),
}));
const minutes = Array.from({length: 60}, (_, index) => ({
	id: String(index).padStart(2, '0'),
	label: String(index).padStart(2, '0'),
}));

export default function TimePicker({label, value, onChange, disabled, invalid, describedBy, onBlur}: FieldProps) {
	const id = useId();
	const [hour, setHour] = useState(value.split(':')[0] || '');
	const [minute, setMinute] = useState(value.split(':')[1] || '');
	useEffect(() => {
		setHour(value.split(':')[0] || '');
		setMinute(value.split(':')[1] || '');
	}, [value]);

	return (
		<div
			className={styles.timeRoot}
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) onBlur?.();
			}}
		>
			<span
				className={styles.label}
				id={id}
			>
				{label}
			</span>
			<input
				disabled={disabled}
				name="time"
				type="hidden"
				value={value}
			/>
			<div
				aria-labelledby={id}
				className={styles.timeControl}
				role="group"
			>
				<Select
					describedBy={describedBy}
					disabled={disabled}
					invalid={invalid}
					label="Часы (МСК)"
					options={hours}
					placeholder="Часы"
					required
					value={hour}
					onChange={(next) => {
						setHour(next);
						onChange(minute ? `${next}:${minute}` : '');
					}}
				/>
				<span
					aria-hidden="true"
					className={styles.separator}
				>
					:
				</span>
				<Select
					describedBy={describedBy}
					disabled={disabled}
					invalid={invalid}
					label="Минуты (МСК)"
					options={minutes}
					placeholder="Минуты"
					required
					value={minute}
					onChange={(next) => {
						setMinute(next);
						onChange(hour ? `${hour}:${next}` : '');
					}}
				/>
			</div>
		</div>
	);
}
