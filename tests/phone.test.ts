import assert from 'node:assert/strict';
import test from 'node:test';

import {formatPhone, phoneCaret, validPhone} from '../src/shared/phone';

test('Russian phone formatting handles pasted prefixes, local mobile numbers and partial input', () => {
	for (const value of ['89991234567', '79991234567', '+7 (999) 123-45-67', '9991234567']) {
		assert.equal(formatPhone(value), '+7 (999) 123-45-67');
	}
	assert.equal(formatPhone(''), '');
	assert.equal(formatPhone('8'), '+7');
	assert.equal(formatPhone('8999'), '+7 (999)');
	assert.equal(formatPhone('8999123'), '+7 (999) 123');
});

test('international and invalid input remain editable without silent truncation', () => {
	for (const value of ['+44 20 7946 0018', '+81 3 1234 5678', '+1 (202) 555-0123', '799912345678', 'letters']) {
		assert.equal(formatPhone(value), value);
	}
	assert.equal(validPhone('+44 20 7946 0018'), true);
	assert.equal(validPhone('+7 (999) 123-45-67'), true);
	for (const value of [
		'123',
		'+7abc9991234567',
		'+7999123456789012',
		'++79991234567',
		'+7 (999) 123',
		'+799912345678',
		'8999123',
	])
		assert.equal(validPhone(value), false);
});

test('caret mapping preserves digit position across formatting and local-prefix insertion', () => {
	const formatted = formatPhone('89991234567');
	assert.equal(phoneCaret('89991234567', 4, formatted), 7);
	assert.equal(phoneCaret('89991234567', 11, formatted), formatted.length);
	assert.equal(phoneCaret('9991234567', 3, formatPhone('9991234567')), 7);
	assert.equal(phoneCaret('+7 (999) 13-45-67', 10, formatPhone('+7 (999) 13-45-67')), 10);
});
