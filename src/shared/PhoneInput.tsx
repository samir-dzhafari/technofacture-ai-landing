'use client';

import type {InputHTMLAttributes} from 'react';

import {formatPhone, phoneCaret} from './phone';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'onKeyDown'> & {
	value: string;
	onValueChange: (value: string) => void;
};

export default function PhoneInput({value, onValueChange, ...props}: Props) {
	function update(input: HTMLInputElement, raw = input.value, caret = input.selectionStart || 0) {
		const next = formatPhone(raw);
		const position = phoneCaret(raw, caret, next);
		onValueChange(next);
		requestAnimationFrame(() => {
			if (document.activeElement === input) input.setSelectionRange(position, position);
		});
	}

	return (
		<input
			{...props}
			inputMode="tel"
			type="tel"
			value={value}
			onChange={(event) => update(event.currentTarget)}
			onKeyDown={(event) => {
				if (
					props.readOnly ||
					event.ctrlKey ||
					event.metaKey ||
					event.altKey ||
					!value.startsWith('+7') ||
					!['Backspace', 'Delete'].includes(event.key)
				)
					return;
				const input = event.currentTarget;

				if (input.selectionStart !== input.selectionEnd) return;
				const direction = event.key === 'Backspace' ? -1 : 1;
				let index = (input.selectionStart || 0) + (direction === -1 ? -1 : 0);
				while (index >= 0 && index < value.length && !/\d/.test(value[index] || '')) index += direction;

				if (index < 0 || index >= value.length) return;
				event.preventDefault();
				update(input, value.slice(0, index) + value.slice(index + 1), index);
			}}
		/>
	);
}
