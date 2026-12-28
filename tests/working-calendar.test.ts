import assert from 'node:assert/strict';
import test from 'node:test';

import {isRussianWorkingDay, nextRussianWorkingDates} from '../src/shared/russian-working-calendar';

test('New Year suggestions skip holidays and transfers across the year boundary', () => {
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2026-12-28T10:00:00+03:00')), [
		'2026-12-29',
		'2026-12-30',
		'2027-01-11',
		'2027-01-12',
		'2027-01-13',
	]);
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2026-01-01T10:00:00+03:00'), 1), ['2026-01-12']);
});

test('federal holidays, observed holidays and transferred working Saturdays follow verified years', () => {
	for (const date of [
		'2026-01-09',
		'2026-02-23',
		'2026-03-09',
		'2026-05-01',
		'2026-05-11',
		'2026-06-12',
		'2026-11-04',
		'2026-12-31',
		'2027-02-22',
		'2027-02-23',
		'2027-03-08',
		'2027-05-03',
		'2027-05-10',
		'2027-06-14',
		'2027-11-05',
		'2027-12-31',
		'2027-02-21',
		'2027-06-13',
	])
		assert.equal(isRussianWorkingDay(date), false, date);
	for (const date of ['2026-02-20', '2026-03-10', '2026-05-12', '2027-02-20', '2027-02-24', '2027-06-15'])
		assert.equal(isRussianWorkingDay(date), true, date);
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2027-02-19T10:00:00+03:00'), 2), ['2027-02-20', '2027-02-24']);
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2027-06-11T10:00:00+03:00'), 1), ['2027-06-15']);
});

test('suggestions use the Moscow date rather than the browser or UTC date', () => {
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2026-12-28T20:59:59Z'), 1), ['2026-12-29']);
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2026-12-28T21:00:00Z'), 1), ['2026-12-30']);
});

test('invalid dates and unknown years fail closed and searches remain bounded', () => {
	for (const date of ['', '2026-02-30', '2026-2-2', '2027-13-01', '2025-12-29', '2028-01-10'])
		assert.equal(isRussianWorkingDay(date), false, date);
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2028-01-01T00:00:00Z')), []);
	assert.deepEqual(nextRussianWorkingDates(NaN), []);
	assert.deepEqual(nextRussianWorkingDates(Infinity), []);
	assert.deepEqual(nextRussianWorkingDates(1e20), []);
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2027-06-01T00:00:00Z'), -1), []);
	assert.deepEqual(nextRussianWorkingDates(Date.parse('2027-12-30T00:00:00Z'), 1000), []);
	const start = Date.parse('2027-06-01T00:00:00Z');
	const dates = nextRussianWorkingDates(start, 1000);
	assert.ok(dates.length > 0 && dates.length <= 90);
	assert.ok(dates.every((date) => Date.parse(`${date}T00:00:00Z`) - start <= 90 * 86400000));
});
