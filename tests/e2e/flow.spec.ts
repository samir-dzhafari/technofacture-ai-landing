import type {Page} from '@playwright/test';
import {expect, test} from '@playwright/test';
import {readFileSync, writeFileSync} from 'node:fs';

import type {Answers} from '../../src/domain/diagnostic/types';

const DATA = JSON.parse(
	readFileSync(new URL('../../src/domain/diagnostic/data.json', import.meta.url), 'utf8'),
) as typeof import('../../src/domain/diagnostic/data.json');

const sample = () => {
	const raw: Record<string, string | string[]> = {
		1: 'S2',
		2: ['DOC', 'CS'],
		3: ['SPEED', 'QUAL'],
		4: 'M3',
		5: 'D2',
		6: 'T2',
		7: 'O1',
		8: 'E1',
		9: 'P1',
		10: ['PILOT', 'ROI'],
	};

	return {
		...Object.fromEntries(
			Object.entries(raw).map(([k, v]) => [
				k,
				{ids: Array.isArray(v) ? v : [v], ...(k === '1' ? {method: 'HYB', outcome: 'MIX'} : {})},
			]),
		),
		company: {industry: 'MAN', size: 'N2'},
	} as Answers;
};

function optionLabel(id: number, code: string) {
	const label = DATA.questions.find((q) => q.id === id)?.options.find((o) => o.id === code)?.label;

	if (!label) throw new Error('Missing option');

	return label;
}

function dropdownOption(code: string) {
	const experience = DATA.questions[0]?.experience;
	const option = [
		...Object.values(DATA.company).flatMap((field) => field.options),
		...(experience?.methods || []),
		...(experience?.outcomes || []),
	].find((item) => item.id === code);

	if (!option) throw new Error('Missing dropdown option');

	return option.label;
}
async function selectDropdown(page: Page, label: string, code: string) {
	await page.getByRole('combobox', {name: label, exact: true}).click();
	await page.getByRole('option', {name: dropdownOption(code), exact: true}).click();
}

test('public pages, responsive widths and real questionnaire', async ({page}) => {
	test.setTimeout(90000);
	for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920, 2560]) {
		await page.setViewportSize({width, height: 900});
		await page.goto('/');
		await expect(page.getByRole('heading', {level: 1})).toContainText('Как на самом деле');
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

		if (width === 390 || width === 1440) {
			const sections = page.locator('[data-reveal]');
			for (let i = 0; i < (await sections.count()); i++) {
				await sections.nth(i).scrollIntoViewIfNeeded();
				await expect(sections.nth(i)).not.toHaveClass(/revealPending/);
			}
			await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
			await page.screenshot({
				path: `.research/screenshots/home-${width}.png`,
				fullPage: true,
				animations: 'disabled',
			});
		}
	}
	await page.setViewportSize({width: 390, height: 844});
	await page.locator('main').getByRole('link', {name: 'Пройти диагностику', exact: true}).click();
	await selectDropdown(page, DATA.company.industry.label, 'MAN');
	await selectDropdown(page, DATA.company.size.label, 'N2');
	await page.getByRole('button', {name: 'Далее'}).click();
	const answers = sample();
	for (const q of DATA.questions) {
		const a = answers[q.id];

		if (!a) throw new Error('Missing fixture');
		for (const id of a.ids) {
			const option = q.options.find((o) => o.id === id);

			if (!option) throw new Error('Missing option');
			await page.getByLabel(option.label, {exact: true}).check();
		}

		if (q.id === 1) {
			await selectDropdown(page, 'Как внедряли ИИ?', a.method || '');
			await selectDropdown(page, 'Как оцениваете опыт?', a.outcome || '');
			await page.reload();
			await expect(page.getByRole('combobox', {name: 'Как внедряли ИИ?', exact: true})).toContainText(
				dropdownOption(a.method || ''),
			);
		}

		if (q.id === 3) await page.screenshot({path: '.research/screenshots/question-390.png', fullPage: true});
		await page.getByRole('button', {name: q.id === 10 ? 'Получить результат' : 'Далее'}).click();
	}
	await expect(page).toHaveURL(/\/result$/);
	await expect(page.getByRole('heading', {level: 1})).toContainText('пилоты');
	await page.screenshot({path: '.research/screenshots/report-390.png', fullPage: true});
	const pdf = await page.request.get('/api/pdf');
	expect(pdf.status()).toBe(200);
	const pdfBytes = await pdf.body();
	expect(pdfBytes.subarray(0, 4).toString()).toBe('%PDF');
	writeFileSync('.research/e2e-report.pdf', pdfBytes);
	let submissions = 0;
	page.on('request', (request) => {
		if (request.method() === 'POST' && request.url().endsWith('/api/requests')) submissions++;
	});
	await expect(page.locator('form')).toHaveAttribute('novalidate', '');
	await expect(page.getByLabel('Email', {exact: true})).not.toHaveAttribute('aria-invalid', 'true');
	await page.getByRole('button', {name: 'Получить PDF на почту'}).click();
	await expect(page.getByLabel('Email', {exact: true})).toBeFocused();
	await expect(page.getByText('Укажите email, на который отправить отчёт.', {exact: true})).toBeVisible();
	await expect(page.getByText('Нужно согласие на обработку данных.', {exact: true})).toBeVisible();
	await page.getByLabel('Email', {exact: true}).fill('invalid-address');
	await page.getByLabel('Email', {exact: true}).press('Tab');
	await expect(page.getByText('Проверьте email. Например, name@company.ru.', {exact: true})).toBeVisible();
	expect(submissions).toBe(0);
	await page.getByLabel('Email', {exact: true}).fill('test@example.invalid');
	await page.getByRole('checkbox').check();
	await page.getByRole('button', {name: 'Получить PDF на почту'}).click();
	await expect(page.getByRole('heading', {name: 'Запрос принят'})).toBeVisible();
	await page.getByRole('button', {name: 'Встреча с экспертом'}).click();
	await expect(page.getByLabel('Email', {exact: true})).toHaveValue('test@example.invalid');
	const beforeInvalidMeeting = submissions;
	await expect(page.getByRole('button', {name: 'Договориться о встрече'})).not.toBeVisible();
	await expect(page.getByLabel('Имя', {exact: true})).not.toBeVisible();
	const dateTrigger = page.getByRole('combobox', {name: 'Предпочтительная дата (МСК)', exact: true});
	await expect(dateTrigger).toBeVisible();
	expect(submissions).toBe(beforeInvalidMeeting);
	await page.setViewportSize({width: 320, height: 640});
	await dateTrigger.focus();
	await dateTrigger.press('ArrowDown');
	const calendar = page.getByRole('dialog');
	await expect(calendar).toBeVisible();
	const todayButton = calendar.locator('[aria-current="date"]');
	await expect(todayButton).toBeFocused();
	const todayNumber = Number(
		new Intl.DateTimeFormat('en', {day: 'numeric', timeZone: 'Europe/Moscow'}).format(new Date()),
	);
	expect(
		await calendar
			.locator('td button')
			.evaluateAll(
				(buttons, today) =>
					buttons.every(
						(button) => Number(button.textContent) >= today || (button as HTMLButtonElement).disabled,
					),
				todayNumber,
			),
	).toBe(true);
	await todayButton.press('ArrowLeft');
	await expect(todayButton).toBeFocused();
	await todayButton.press('Home');
	await expect(todayButton).toBeFocused();
	await todayButton.press('End');
	await page.keyboard.press('PageDown');
	await page.keyboard.press('PageUp');
	await page.keyboard.press('Escape');
	await expect(calendar).toHaveCount(0);
	await expect(dateTrigger).toBeFocused();
	await page.evaluate(() => {
		const button = document.querySelector('[aria-haspopup="dialog"]');

		if (button) window.scrollBy({top: button.getBoundingClientRect().top - 500, behavior: 'instant'});
	});
	await dateTrigger.click();
	await expect(calendar).toBeVisible();
	const calendarBox = await calendar.boundingBox();
	const triggerBox = await dateTrigger.boundingBox();
	expect(calendarBox).not.toBeNull();

	if (calendarBox && triggerBox) {
		expect(calendarBox.x).toBeGreaterThanOrEqual(0);
		expect(calendarBox.x + calendarBox.width).toBeLessThanOrEqual(320);
		expect(calendarBox.y).toBeGreaterThanOrEqual(0);
		expect(calendarBox.y + calendarBox.height).toBeLessThanOrEqual(triggerBox.y);
	}
	await calendar.screenshot({path: '.research/screenshots/calendar-320.png', animations: 'disabled'});
	await todayButton.press('ArrowRight');
	await page.keyboard.press('Enter');
	const tomorrow = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Moscow'}).format(
		new Date(Date.now() + 86400000),
	);
	await expect(page.locator('input[name="date"]')).toHaveValue(tomorrow);
	for (const [label, value] of [
		['Часы (МСК)', '14'],
		['Минуты (МСК)', '07'],
	]) {
		if (label && value) {
			await page.getByRole('combobox', {name: label, exact: true}).click();
			await page.getByRole('option', {name: value, exact: true}).click();
		}
	}
	await expect(page.locator('input[name="time"]')).toHaveValue('14:07');
	await dateTrigger.click();
	await page.keyboard.press('ArrowRight');
	await page.keyboard.press('Enter');
	await expect(page.locator('input[name="time"]')).toHaveValue('');
	for (const [label, value] of [
		['Часы (МСК)', '14'],
		['Минуты (МСК)', '07'],
	]) {
		if (label && value) {
			await page.getByRole('combobox', {name: label, exact: true}).click();
			await page.getByRole('option', {name: value, exact: true}).click();
		}
	}
	await page.setViewportSize({width: 390, height: 844});
	for (const [label, value] of [
		['Имя', 'Тест'],
		['Фамилия', 'Тестовый'],
		['Компания', 'Проверка'],
		['Должность', 'Директор'],
		['Телефон', '89990000000'],
	]) {
		if (label && value) await page.getByLabel(label, {exact: true}).fill(value);
	}
	const phone = page.getByLabel('Телефон', {exact: true});
	await expect(phone).toHaveValue('+7 (999) 000-00-00');
	await phone.fill('wrong');
	await phone.press('Tab');
	await expect(phone).toHaveAttribute('aria-invalid', 'true');
	await page.getByRole('button', {name: 'Договориться о встрече'}).click();
	expect(submissions).toBe(beforeInvalidMeeting);
	await phone.fill('+44 20 7946 0018');
	await expect(phone).toHaveValue('+44 20 7946 0018');
	await phone.fill('89990000000');
	await phone.evaluate((input: HTMLInputElement) => input.setSelectionRange(9, 9));
	await phone.press('Backspace');
	expect((await phone.inputValue()).replace(/\D/g, '')).toHaveLength(10);
	await phone.fill('89990000000');
	await page.getByRole('checkbox').check();
	await page.getByRole('button', {name: 'Договориться о встрече'}).click();
	await expect(page.getByRole('heading', {name: 'Запрос принят'})).toBeVisible();
	await page.getByRole('link', {name: 'Изменить ответы'}).click();
	await expect(page.getByRole('combobox', {name: DATA.company.industry.label, exact: true})).toContainText(
		dropdownOption('MAN'),
	);
});
test('marketing demo is isolated and private results inaccessible without session', async ({page, request}) => {
	expect((await request.get('/api/result')).status()).toBe(401);
	expect((await request.get('/api/pdf')).status()).toBe(401);
	await page.goto('/demo');
	await expect(page.getByRole('heading', {level: 1, name: 'Прагматик'})).toBeVisible();
	await expect(page.getByText('Демонстрационные ответы · не оценка реальной компании')).toBeVisible();
	await expect(page.getByRole('heading', {name: 'Карта ИИ-зрелости', exact: true})).toBeVisible();
	await expect(page.getByRole('meter')).toHaveCount(5);
	await expect(page.getByRole('link', {name: 'Дорожная карта на 90 дней'})).toHaveAttribute('href', '#roadmap');
	expect(await page.getByRole('button', {name: 'PDF на почту'}).count()).toBe(0);
});

async function openPersonalReport(page: Page) {
	const response = await page.request.get('/api/demo');
	const payload: unknown = await response.json();
	await page.route('**/api/result', (route) => route.fulfill({json: payload}));
	await page.goto('/result');
}

test('meeting preferences reveal contacts and retry the same request without losing them', async ({page}) => {
	const response = await page.request.get('/api/demo');
	const payload = (await response.json()) as Record<string, unknown>;
	const snapshotId = '12345678-1234-1234-1234-123456789abc';
	await page.route('**/api/result', (route) => route.fulfill({json: {...payload, snapshotId}}));
	const attempts: Record<string, unknown>[] = [];
	await page.route('**/api/requests', async (route) => {
		attempts.push(route.request().postDataJSON() as Record<string, unknown>);
		await route.fulfill(
			attempts.length === 1
				? {status: 503, json: {error: 'Тестовый сбой соединения'}}
				: {
						json: {
							requestId: 'local-meeting-check',
							pdfStatus: 'not_required',
							emailStatus: 'not_required',
							submissionStatus: 'simulated',
						},
					},
		);
	});
	await page.goto('/result');
	await page.getByRole('button', {name: 'Встреча с экспертом', exact: true}).click();
	await expect(page.getByLabel('Имя', {exact: true})).not.toBeVisible();
	const dates = page.getByRole('group', {name: 'Предпочтительная дата встречи'}).getByRole('button');
	await expect(dates).toHaveCount(5);
	await dates.first().focus();
	await dates.first().press('Enter');
	await page.getByRole('button', {name: '14:00', exact: true}).click();
	await page.getByRole('button', {name: 'Договориться о встрече'}).click();
	await expect(page.getByLabel('Имя', {exact: true})).toBeFocused();
	expect(attempts).toHaveLength(0);
	await page.getByLabel('Имя', {exact: true}).fill('Тест');
	await dates.nth(1).click();
	await expect(page.getByLabel('Имя', {exact: true})).not.toBeVisible();
	await expect(page.locator('input[name="time"]')).toHaveValue('');
	await page.getByRole('button', {name: '15:30', exact: true}).click();
	await expect(page.getByLabel('Имя', {exact: true})).toHaveValue('Тест');
	for (const [label, value] of [
		['Фамилия', 'Тестовый'],
		['Компания', 'Проверка'],
		['Должность', 'Директор'],
		['Телефон', '89990000000'],
		['Email', 'meeting@example.invalid'],
	]) {
		if (label && value) await page.getByLabel(label, {exact: true}).fill(value);
	}
	await page.getByRole('checkbox').check();
	await page.getByRole('button', {name: 'Договориться о встрече'}).click();
	await expect(page.getByText('Тестовый сбой соединения', {exact: true})).toBeVisible();
	await page.getByRole('button', {name: 'Повторить отправку'}).click();
	await expect(page.getByRole('heading', {name: 'Запрос принят'})).toBeVisible();
	expect(attempts).toHaveLength(2);
	expect(attempts[1]).toEqual(attempts[0]);
	expect(attempts[0]).toMatchObject({type: 'MEETING', snapshotId, time: '15:30', name: 'Тест', consent: true});
});

test('keyboard, selection limits, conditional cleanup and conflict confirmation', async ({page}) => {
	await page.goto('/');
	await page.keyboard.press('Tab');
	await expect(page.getByRole('link', {name: 'К содержанию'})).toBeFocused();
	const answers = sample();
	answers[1] = {ids: ['S0']};
	answers[9] = {ids: ['P3']};
	await page.goto('/diagnostic');
	await page.evaluate(
		(value) => sessionStorage.setItem('tf-ai-v4-draft', JSON.stringify({answers: value, step: 10})),
		answers,
	);
	await page.reload();
	await page.getByRole('button', {name: 'Получить результат'}).click();
	await expect(page.getByRole('heading', {name: 'Уточним ответы?'})).toBeVisible();
	await expect(page.getByRole('heading', {name: 'Уточним ответы?'})).toBeFocused();
	await expect(page.getByRole('alert').getByRole('button')).toHaveCount(2);
	await expect(page.getByRole('button', {name: 'К первому вопросу', exact: true})).toBeVisible();
	await expect(page.getByRole('button', {name: '← Назад', exact: true})).toHaveCount(0);
	await expect(page.getByRole('button', {name: 'Получить результат', exact: true})).toHaveCount(0);
	await page.getByRole('button', {name: 'Подтверждаю ответы'}).click();
	await expect(page).toHaveURL(/\/result$/);
	await expect(page.getByText('Предварительный результат', {exact: true})).toBeVisible();
	await page.getByRole('link', {name: 'Изменить ответы'}).click();
	await page.getByRole('button', {name: 'Далее'}).click();
	await page.getByLabel(optionLabel(1, 'S2'), {exact: true}).check();
	await selectDropdown(page, 'Как внедряли ИИ?', 'OWN');
	await selectDropdown(page, 'Как оцениваете опыт?', 'MIX');
	await page.getByLabel(optionLabel(1, 'S0'), {exact: true}).check();
	expect(await page.getByLabel('Как внедряли ИИ?').count()).toBe(0);
	await page.getByRole('button', {name: 'Далее'}).click();
	const q = DATA.questions[1];

	if (!q) throw new Error('Missing question');
	await page.getByLabel(optionLabel(2, 'NONE'), {exact: true}).check();
	for (const id of ['DOC', 'CS']) await expect(page.getByLabel(optionLabel(2, id), {exact: true})).not.toBeChecked();
	await page.getByLabel(optionLabel(2, 'DOC'), {exact: true}).check();
	await expect(page.getByLabel(optionLabel(2, 'NONE'), {exact: true})).not.toBeChecked();
});

test('snapshot PDF stays stable and lost response survives reload', async ({page}) => {
	await page.goto('/');
	const first = await page.evaluate(async (answers) => {
		const r = await fetch('/api/diagnostic', {
			method: 'POST',
			headers: {'Content-Type': 'application/json'},
			body: JSON.stringify({answers}),
		});

		return r.json() as Promise<{snapshotId: string}>;
	}, sample());
	const original = await page.request.get('/api/pdf', {headers: {'X-Result-Version': first.snapshotId}});
	expect(original.status()).toBe(200);
	const originalBytes = await original.body();
	const changed = sample();
	changed[4] = {ids: ['M0']};
	await page.evaluate(async (answers) => {
		await fetch('/api/diagnostic', {
			method: 'POST',
			headers: {'Content-Type': 'application/json'},
			body: JSON.stringify({answers}),
		});
	}, changed);
	const stable = await page.request.get('/api/pdf', {headers: {'X-Result-Version': first.snapshotId}});
	expect(await stable.body()).toEqual(originalBytes);
	await page.goto('/result');
	let accepted = '';
	await page.route('**/api/requests', async (route) => {
		if (route.request().method() !== 'POST') {
			await route.continue();

			return;
		}
		const r = await route.fetch();
		const value = (await r.json()) as {requestId: string};
		accepted = value.requestId;
		await route.abort('failed');
	});
	await page.getByLabel('Email', {exact: true}).fill('retry@example.invalid');
	await page.getByRole('checkbox').check();
	await page.getByRole('button', {name: 'Получить PDF на почту'}).click();
	await expect.poll(() => accepted).toBeTruthy();
	await expect(page.getByRole('button', {name: 'Повторить отправку'})).toBeEnabled();
	await page.unroute('**/api/requests');
	await page.reload();
	await expect(page.getByRole('button', {name: 'Повторить отправку'})).toBeVisible();
	const response = page.waitForResponse((r) => r.url().endsWith('/api/requests') && r.request().method() === 'POST');
	await page.getByRole('button', {name: 'Повторить отправку'}).click();
	expect(((await (await response).json()) as {requestId: string}).requestId).toBe(accepted);
	await expect(page.getByRole('heading', {name: 'Запрос принят'})).toBeVisible();
	await page.getByRole('button', {name: 'Встреча с экспертом'}).click();
	await page.getByRole('button', {name: 'PDF на почту', exact: true}).click();
	await expect(page.getByRole('heading', {name: 'Запрос принят'})).toBeVisible();
});

test('scroll reveals preserve reduced-motion accessibility', async ({page}) => {
	await page.emulateMedia({reducedMotion: 'no-preference'});
	await page.goto('/');
	await expect.poll(() => page.locator('.revealPending').count()).toBeGreaterThan(0);
	const method = page.locator('#method');
	await method.scrollIntoViewIfNeeded();
	await expect(method).not.toHaveClass(/revealPending/);
	await expect(method).toHaveCSS('opacity', '1');
	for (const name of ['Карта внедрения', 'Профиль компании', 'План на 90 дней']) {
		const item = method.locator('[data-reveal]').filter({has: page.getByRole('heading', {name, exact: true})});
		await item.scrollIntoViewIfNeeded();
		await expect(item).not.toHaveClass(/revealPending/);
		await expect(item).toHaveCSS('opacity', '1');
	}
	await page.emulateMedia({reducedMotion: 'reduce'});
	await expect(page.locator('.revealPending')).toHaveCount(0);
	await page.reload();
	await expect(page.locator('.revealPending')).toHaveCount(0);
	await page.emulateMedia({reducedMotion: 'no-preference'});
	await openPersonalReport(page);
	await expect(page.getByRole('heading', {level: 1})).toBeVisible();
	await expect.poll(() => page.locator('.revealPending').count()).toBeGreaterThan(0);
	const reportSection = page.locator('section[data-reveal]').filter({
		has: page.getByRole('heading', {name: 'План на 90 дней', exact: true}),
	});
	await reportSection.scrollIntoViewIfNeeded();
	await expect(reportSection).not.toHaveClass(/revealPending/);
	await expect(reportSection).toHaveCSS('opacity', '1');
	await page.emulateMedia({reducedMotion: 'reduce'});
	await expect(page.locator('.revealPending')).toHaveCount(0);
});

test('radar chart is readable at narrow widths with textual statuses', async ({page}) => {
	await openPersonalReport(page);
	await expect(page.getByRole('img', {name: 'Карта шести направлений внедрения ИИ'})).toBeVisible();
	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({width, height: 900});
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
	}
	await page.setViewportSize({width: 390, height: 844});
	await page.locator('figure').scrollIntoViewIfNeeded();
	await page.locator('figure').screenshot({path: '.research/screenshots/radar-390.png'});
	await page.setViewportSize({width: 1440, height: 1000});
	await page.locator('figure').screenshot({path: '.research/screenshots/radar-1440.png'});
});

test('unknown radar directions route the contour through center with explicit labels', async ({page, request}) => {
	const response = await request.get('/api/demo');
	const payload = (await response.json()) as {
		result: {scores: Record<string, number | null>; status_labels: Record<string, string>};
	};
	payload.result.scores.D = null;
	payload.result.status_labels.D = 'Недостаточно информации';
	payload.result.scores.P = null;
	payload.result.status_labels.P = 'Недостаточно информации';
	await page.route('**/api/result', (route) => route.fulfill({json: payload}));
	await page.goto('/result');
	await expect(page.getByRole('img', {name: 'Карта шести направлений внедрения ИИ'})).toBeVisible();
	await expect(page.locator('figure svg polygon')).toHaveCount(5);
	await expect(page.locator('figure svg polygon').last()).toHaveAttribute('points', /320,250/);
	const missingEdges = page.locator('figure svg line[data-unknown="true"]');
	await expect(missingEdges).toHaveCount(3);
	await expect(missingEdges.first()).toHaveCSS('stroke', 'rgb(213, 18, 18)');
	await expect(missingEdges.first()).toHaveCSS('stroke-dasharray', /5(?:px)?[, ]+4(?:px)?/);
	await expect(page.locator('figure svg line[data-unknown="false"]').first()).toHaveCSS('stroke-dasharray', 'none');
	await expect(page.getByText('Профиль пока неполный')).toBeVisible();
	await expect(page.getByText('Нет оценки: данные, процессы.')).toBeVisible();
	await expect(page.locator('figure svg tspan', {hasText: 'Нет оценки'})).toHaveCount(2);
	await expect(page.locator('dd').filter({hasText: 'Недостаточно информации'})).toHaveCount(2);
	await page.locator('figure').screenshot({path: '.research/screenshots/radar-incomplete.png'});
});
