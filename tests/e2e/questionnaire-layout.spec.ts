import type {Locator, Page} from '@playwright/test';
import {expect, test} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {mkdir, writeFile} from 'node:fs/promises';

import type {Answers, DiagnosticResult} from '../../src/domain/diagnostic/types';

const DATA = JSON.parse(
	readFileSync(new URL('../../src/domain/diagnostic/questionnaire.json', import.meta.url), 'utf8'),
) as typeof import('../../src/domain/diagnostic/questionnaire.json');

const selections: Record<number, string[]> = {
	1: ['S2'],
	2: ['DOC', 'CS'],
	3: ['SPEED', 'QUAL'],
	4: ['M3'],
	5: ['D2'],
	6: ['T2'],
	7: ['O1'],
	8: ['E1'],
	9: ['P1'],
	10: ['PILOT', 'ROI'],
};
const viewports = [
	{width: 1440, height: 900},
	{width: 1280, height: 720},
	{width: 390, height: 844},
	{width: 320, height: 640},
	{width: 720, height: 450},
	{width: 320, height: 400},
];

async function unobstructed(control: Locator, page: Page) {
	await expect(control).toBeVisible();
	const bounds = await control.boundingBox();
	const viewport = page.viewportSize();
	expect(bounds).not.toBeNull();
	expect(viewport).not.toBeNull();

	if (!bounds || !viewport) throw new Error('Missing control bounds');
	expect(bounds.x).toBeGreaterThanOrEqual(0);
	expect(bounds.y).toBeGreaterThanOrEqual(0);
	expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
	expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
	expect(
		await control.evaluate((element) => {
			const box = element.getBoundingClientRect();
			const points = [
				[box.x + box.width / 2, box.y + box.height / 2],
				[box.x + 3, box.y + 3],
				[box.right - 3, box.bottom - 3],
			];

			return points.every(([x, y]) => {
				const hit = document.elementFromPoint(x || 0, y || 0);

				return !!hit && element.contains(hit);
			});
		}),
	).toBe(true);

	return bounds;
}

for (const viewport of viewports) {
	test(`all questionnaire steps keep actions visible at ${viewport.width}x${viewport.height}`, async ({page}) => {
		test.setTimeout(90000);
		await page.setViewportSize(viewport);
		const folder = `tmp/questionnaire-layout/${viewport.width}x${viewport.height}`;
		await mkdir(folder, {recursive: true});
		let answers: Answers | undefined;
		const fixture = await page.request.get('/api/demo');
		const {result} = (await fixture.json()) as {result: DiagnosticResult};
		let completions = 0;
		let leads = 0;
		await page.route('**/api/events', (route) => route.fulfill({status: 204}));
		await page.route('**/api/requests', (route) => {
			leads++;

			return route.abort();
		});
		await page.route('**/api/diagnostic', (route) => {
			const input = route.request().postDataJSON() as {answers: Answers; confirmConflict?: boolean};
			expect(input.answers.company).toEqual({industry: 'MAN', size: 'N2'});
			for (const question of DATA.questions)
				expect(input.answers[question.id]?.ids).toEqual(selections[question.id]);
			expect(input.answers[1]).toMatchObject({method: 'HYB', outcome: 'MIX'});
			answers = input.answers;
			completions++;

			return route.fulfill({json: {status: 'ok'}});
		});
		await page.route('**/api/result', (route) =>
			route.fulfill({json: {answers, result, snapshotId: '12345678-1234-1234-1234-123456789abc'}}),
		);
		await page.goto('/diagnostic');
		const measurements: unknown[] = [];

		async function checkpoint(step: number, phase: string) {
			const main = page.getByRole('main');
			const next = main.getByRole('button', {name: step === 10 ? 'Получить результат' : 'Далее'});
			const back = step
				? main.getByRole('button', {name: 'Назад'})
				: main.getByRole('link', {name: 'На главную'});
			const nextBounds = await unobstructed(next, page);
			await unobstructed(back, page);
			const geometry = await page.evaluate(() => {
				const header = document.querySelector('header')?.getBoundingClientRect();
				const heading = document.querySelector('h1')?.getBoundingClientRect();
				const navigation = document
					.querySelector('nav[aria-label="Этапы диагностики"]')
					?.getBoundingClientRect();
				const content = document.querySelector('h1')?.parentElement;
				const body = content?.getBoundingClientRect();

				return {
					scrollY: window.scrollY,
					overflow: document.documentElement.scrollWidth > window.innerWidth,
					headerBottom: header?.bottom || 0,
					headingTop: heading?.top || 0,
					navigationTop: navigation?.top || 0,
					navigationBottom: navigation?.bottom || 0,
					contentTop: body?.top || 0,
					contentBottom: body?.bottom || 0,
					innerScroll: content?.scrollTop || 0,
				};
			});
			expect(geometry.scrollY).toBe(0);
			expect(geometry.overflow).toBe(false);
			expect(geometry.navigationTop).toBeGreaterThanOrEqual(geometry.headerBottom - 1);
			expect(geometry.contentTop).toBeGreaterThanOrEqual(geometry.navigationBottom - 1);
			expect(geometry.contentBottom).toBeLessThanOrEqual(nextBounds.y + 1);

			if (phase === 'opened') expect(geometry.headingTop).toBeGreaterThanOrEqual(geometry.contentTop - 1);
			measurements.push({step, phase, next: nextBounds, ...geometry});
		}

		await expect(page.getByRole('heading', {name: 'Расскажите о компании'})).toBeVisible();
		await checkpoint(0, 'opened');
		for (const [key, field] of Object.entries(DATA.company)) {
			await page.getByRole('combobox', {name: field.label, exact: true}).click();
			const code = key === 'industry' ? 'MAN' : 'N2';
			await page
				.getByRole('option', {name: field.options.find((item) => item.id === code)?.label, exact: true})
				.click();
		}
		await checkpoint(0, 'answered');
		await page.screenshot({path: `${folder}/00-company.png`, animations: 'disabled'});
		await page.getByRole('button', {name: 'Далее'}).click();
		for (const question of DATA.questions) {
			await expect(page.getByRole('heading', {level: 1})).toHaveText(question.title);
			await checkpoint(question.id, 'opened');
			for (const code of selections[question.id] || []) {
				const label = question.options.find((item) => item.id === code)?.label;

				if (!label) throw new Error(`Missing option ${code}`);
				await page.getByLabel(label, {exact: true}).check();
			}

			if (question.id === 1) {
				for (const [label, selected] of [
					['Как внедряли ИИ?', 'Сочетали несколько подходов'],
					['Как оцениваете опыт?', 'Смешанный'],
				]) {
					await page.getByRole('combobox', {name: label, exact: true}).click();
					await page.getByRole('option', {name: selected, exact: true}).click();
				}
				await checkpoint(question.id, 'expanded');
			}

			if (question.comment) await page.getByRole('textbox').fill('Тестовый комментарий. '.repeat(20));
			await checkpoint(question.id, 'answered');
			await page.screenshot({
				path: `${folder}/${String(question.id).padStart(2, '0')}.png`,
				animations: 'disabled',
			});
			await page.getByRole('button', {name: question.id === 10 ? 'Получить результат' : 'Далее'}).click();
		}
		await expect(page).toHaveURL(/\/result$/);
		await expect(page.getByRole('heading', {level: 1})).toHaveText('Вечные пилоты');
		expect(completions).toBe(1);
		expect(leads).toBe(0);
		await writeFile(`${folder}/measurements.json`, JSON.stringify(measurements, null, 2));
	});
}
