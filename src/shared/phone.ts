export function formatPhone(value: string) {
	if (!/^[+\d\s()-]*$/.test(value)) return value;
	const digits = value.replace(/\D/g, '');
	const russian = digits.startsWith('7') || (!value.trim().startsWith('+') && /^[89]/.test(digits));

	if (!russian || digits.length > (digits.startsWith('9') ? 10 : 11)) return value;
	const local = /^[78]/.test(digits) ? digits.slice(1) : digits;
	let formatted = '+7';

	if (local.length) formatted += ` (${local.slice(0, 3)}`;

	if (local.length >= 3) formatted += ')';

	if (local.length > 3) formatted += ` ${local.slice(3, 6)}`;

	if (local.length > 6) formatted += `-${local.slice(6, 8)}`;

	if (local.length > 8) formatted += `-${local.slice(8, 10)}`;

	return formatted;
}

export function phoneCaret(raw: string, position: number, formatted: string) {
	let digits = raw.slice(0, position).replace(/\D/g, '').length;

	if (!raw.trim().startsWith('+') && raw.replace(/\D/g, '').startsWith('9') && formatted.startsWith('+7')) digits++;

	if (!digits) return Math.min(position, formatted.length);
	for (let index = 0; index < formatted.length; index++) {
		if (/\d/.test(formatted[index] || '') && --digits === 0) return index + 1;
	}

	return formatted.length;
}

export function validPhone(value: string) {
	const input = value.trim();
	const digits = input.replace(/\D/g, '');

	if (!/^\+?[\d\s()-]{7,30}$/.test(input) || !/^\d{7,15}$/.test(digits)) return false;

	if (digits.startsWith('7') || (!input.startsWith('+') && digits.startsWith('8'))) return digits.length === 11;

	if (!input.startsWith('+') && digits.startsWith('9')) return digits.length === 10;

	return true;
}
