export const supportedCalendarYears = [2026, 2027] as const;

const holidays = new Set([
	'01-01',
	'01-02',
	'01-03',
	'01-04',
	'01-05',
	'01-06',
	'01-07',
	'01-08',
	'02-23',
	'03-08',
	'05-01',
	'05-09',
	'06-12',
	'11-04',
]);

// Annual transfers and observed holidays for the federal five-day workweek.
// Sources and the annual update procedure are documented in docs/WORKING_CALENDAR.md.
const additionalDaysOff: Record<number, ReadonlySet<string>> = {
	2026: new Set(['01-09', '03-09', '05-11', '12-31']),
	2027: new Set(['02-22', '05-03', '05-10', '06-14', '11-05', '12-31']),
};
const workingWeekends: Record<number, ReadonlySet<string>> = {
	2026: new Set(),
	2027: new Set(['02-20']),
};
const moscowDate = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Moscow'});

export function isRussianWorkingDay(value: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
	const date = new Date(`${value}T12:00:00Z`);

	if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;
	const year = date.getUTCFullYear();
	const daysOff = additionalDaysOff[year];

	// An unverified year must not silently fall back to a weekend-only calendar.
	if (!daysOff) return false;
	const day = value.slice(5);

	if (holidays.has(day) || daysOff.has(day)) return false;

	if (workingWeekends[year]?.has(day)) return true;

	return date.getUTCDay() !== 0 && date.getUTCDay() !== 6;
}

export function nextRussianWorkingDates(now: number, count = 5): string[] {
	if (!Number.isFinite(now) || !Number.isFinite(count) || count < 1) return [];
	const current = new Date(now);

	if (!Number.isFinite(current.getTime())) return [];
	const start = Date.parse(`${moscowDate.format(current)}T12:00:00Z`);
	const dates: string[] = [];
	for (let offset = 1; offset <= 90 && dates.length < Math.floor(count); offset++) {
		const value = new Date(start + offset * 86400000).toISOString().slice(0, 10);

		if (isRussianWorkingDay(value)) dates.push(value);
	}

	return dates;
}
